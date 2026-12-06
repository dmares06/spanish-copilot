"""Who is calling, and how much they may use."""
import time
from collections import defaultdict, deque

import httpx
import jwt
from fastapi import Depends, Header, HTTPException

from config import settings

_jwks = jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json") if settings.supabase_url else None


def current_user(authorization: str = Header(default="")) -> str:
    """Return the caller's user id from their Supabase access token."""
    if not settings.auth_enabled:
        return "local-dev"   # only reachable outside production (see config.py)

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Sign in to continue.")
    try:
        if _jwks:
            key = _jwks.get_signing_key_from_jwt(token).key
            claims = jwt.decode(token, key, algorithms=["ES256", "RS256"], audience="authenticated")
        else:
            claims = jwt.decode(token, settings.supabase_jwt_secret, algorithms=["HS256"], audience="authenticated")
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session has expired. Sign in again.")
    if not claims.get("sub"):
        raise HTTPException(401, "Sign in to continue.")
    return claims["sub"]


class Limiter:
    """Per-user limits, kept in memory.

    This is correct for a single server process. Before running more than one,
    move these counters to shared storage (Postgres or Redis).
    """

    def __init__(self):
        self._recent: dict[str, deque] = defaultdict(deque)   # request times in the last minute
        self._turns: dict[str, int] = {}                      # turns used today
        self._day = 0

    def check_rate(self, user: str) -> None:
        now = time.monotonic()
        if len(self._recent) > 50_000:   # forget users who have gone quiet, so memory stays bounded
            self._recent = defaultdict(deque, {u: q for u, q in self._recent.items() if q and now - q[-1] <= 60})
        recent = self._recent[user]
        while recent and now - recent[0] > 60:
            recent.popleft()
        if len(recent) >= settings.requests_per_minute:
            raise HTTPException(429, "You're going very fast. Wait a few seconds and try again.")
        recent.append(now)

    def use_turn(self, user: str) -> None:
        today = int(time.time() // 86400)   # the quota resets at midnight UTC
        if today != self._day:
            self._day, self._turns = today, {}
        used = self._turns.get(user, 0)
        if used >= settings.turns_per_day:
            raise HTTPException(429, "You've reached today's practice limit. Come back tomorrow!")
        self._turns[user] = used + 1


limiter = Limiter()


def rate_limited_user(user: str = Depends(current_user)) -> str:
    limiter.check_rate(user)
    return user


async def delete_account(user: str) -> None:
    """Delete the user from Supabase; their saved progress goes with them (see supabase/schema.sql)."""
    if not (settings.supabase_url and settings.supabase_service_key):
        raise HTTPException(503, "Account deletion is not configured.")
    key = settings.supabase_service_key
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.delete(
                f"{settings.supabase_url}/auth/v1/admin/users/{user}",
                headers={"apikey": key, "Authorization": f"Bearer {key}"},
            )
    except httpx.HTTPError:
        raise HTTPException(502, "Couldn't delete the account right now. Try again.")
    if response.status_code not in (200, 204, 404):   # 404: already gone
        print(f"Account deletion failed {response.status_code}: {response.text[:300]}")
        raise HTTPException(502, "Couldn't delete the account right now. Try again.")

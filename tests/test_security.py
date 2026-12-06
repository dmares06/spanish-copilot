import time

import jwt
import pytest
from fastapi import HTTPException

import security
from config import Settings

SECRET = "test-secret-that-is-long-enough-for-hs256"


def token(**claims):
    return jwt.encode({"sub": "user-1", "aud": "authenticated", "exp": time.time() + 60, **claims}, SECRET, algorithm="HS256")


@pytest.fixture
def auth_on(monkeypatch):
    monkeypatch.setattr(security, "settings", Settings(supabase_jwt_secret=SECRET, supabase_url=""))
    monkeypatch.setattr(security, "_jwks", None)


def test_without_auth_configured_everyone_is_local_dev():
    assert security.current_user("") == "local-dev"


def test_valid_token_returns_the_user(auth_on):
    assert security.current_user(f"Bearer {token()}") == "user-1"


@pytest.mark.parametrize("header", [
    "", "Bearer", "Basic abc", "Bearer not-a-token",
    lambda: f"Bearer {token(exp=time.time() - 10)}",            # expired
    lambda: f"Bearer {token(aud='anon')}",                      # wrong audience
    lambda: "Bearer " + jwt.encode({"sub": "u", "aud": "authenticated"}, "another-secret-of-sufficient-length-here", algorithm="HS256"),
    lambda: "Bearer " + jwt.encode({"sub": "u", "aud": "authenticated"}, None, algorithm="none"),
])
def test_bad_tokens_are_refused(auth_on, header):
    with pytest.raises(HTTPException) as err:
        security.current_user(header() if callable(header) else header)
    assert err.value.status_code == 401


def test_rate_limit_and_daily_quota(monkeypatch):
    monkeypatch.setattr(security, "settings", Settings(requests_per_minute=3, turns_per_day=2))
    limiter = security.Limiter()
    for _ in range(3):
        limiter.check_rate("a")
    with pytest.raises(HTTPException) as err:
        limiter.check_rate("a")
    assert err.value.status_code == 429
    limiter.check_rate("b")   # other users are unaffected

    limiter.use_turn("a"); limiter.use_turn("a")
    with pytest.raises(HTTPException):
        limiter.use_turn("a")


def test_production_refuses_to_start_without_auth(monkeypatch):
    import importlib
    import config
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_JWT_SECRET", raising=False)
    with pytest.raises(RuntimeError):
        importlib.reload(config)
    monkeypatch.undo()
    importlib.reload(config)

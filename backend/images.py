"""
Stock photos for vocabulary and mission scenes (Pexels).

Looks up one photo per search term and remembers the answer on disk, so each
word costs a single API request ever. Without a PEXELS_API_KEY the lookup
returns nothing and the app falls back to emoji.
"""
import json
import os
from pathlib import Path
from typing import Optional

import httpx

PEXELS_API_KEY = os.environ.get("PEXELS_API_KEY", "")
PEXELS_SEARCH_URL = "https://api.pexels.com/v1/search"
CACHE_FILE = Path(__file__).parent.parent / ".cache" / "images.json"
MAX_QUERY_LENGTH = 60

_cache: Optional[dict] = None


def images_enabled() -> bool:
    return bool(PEXELS_API_KEY)


def _load_cache() -> dict:
    global _cache
    if _cache is None:
        try:
            _cache = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            _cache = {}
    return _cache


def _save_cache() -> None:
    try:
        CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
        CACHE_FILE.write_text(json.dumps(_cache, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError:
        pass  # the cache is an optimisation; the lookup still worked


async def search_pexels(query: str) -> Optional[dict]:
    """One Pexels search. Returns photo info, or None when nothing matches."""
    async with httpx.AsyncClient(timeout=6.0) as client:
        response = await client.get(
            PEXELS_SEARCH_URL,
            headers={"Authorization": PEXELS_API_KEY},
            params={"query": query, "per_page": 1},
        )
        response.raise_for_status()
        photos = response.json().get("photos") or []
    if not photos:
        return None
    photo = photos[0]
    return {
        "url": photo["src"]["medium"],
        "alt": photo.get("alt") or "",
        "photographer": photo.get("photographer") or "",
        "page_url": photo.get("url") or "https://www.pexels.com",
    }


async def find_image(query: str) -> Optional[dict]:
    """Photo for a search term, from the cache when possible."""
    query = " ".join(query.lower().split())[:MAX_QUERY_LENGTH]
    if not query or not images_enabled():
        return None

    cache = _load_cache()
    if query in cache:
        return cache[query]

    try:
        result = await search_pexels(query)
    except (httpx.HTTPError, KeyError, ValueError):
        return None  # network trouble or rate limit: don't remember, try again later

    cache[query] = result  # "no match" is remembered too
    _save_cache()
    return result

"""Calls to the conversation model, and tolerant parsing of what it returns."""
import json

import httpx
from fastapi import HTTPException

from config import settings


async def complete(system: str, messages: list[dict], max_tokens: int = 500) -> str:
    """Run a chat completion that should return a JSON object. Returns the raw text."""
    if not settings.llm_api_key:
        raise HTTPException(503, "The conversation service is not configured.")

    headers = {"Authorization": f"Bearer {settings.llm_api_key}"}
    payload = {
        "model": settings.llm_model,
        "messages": [{"role": "system", "content": system}, *messages],
        "temperature": 0.7,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }
    url = f"{settings.llm_base_url}/chat/completions"

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 400:
                # Some models don't support JSON mode; the prompt still asks for JSON.
                payload.pop("response_format")
                response = await client.post(url, headers=headers, json=payload)
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach the conversation service. Try again.")

    if response.status_code >= 400:
        # Details (bad key, no credits) belong in the server log, not in the app.
        print(f"LLM error {response.status_code}: {response.text[:300]}")
        raise HTTPException(502, "The conversation service is unavailable. Try again in a moment.")

    try:
        return response.json()["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(502, "The conversation service returned an unexpected response.")


def parse_object(raw: str) -> dict | None:
    """Parse a JSON object out of a model response, tolerating code fences and stray text."""
    start, end = raw.find("{"), raw.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        data = json.loads(raw[start:end + 1])
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def text(value, limit: int = 600) -> str:
    return value.strip()[:limit] if isinstance(value, str) else ""


def phrases(items, limit: int) -> list[dict]:
    """Keep only well-formed {text, translation, romanization?} entries."""
    out = []
    for item in items if isinstance(items, list) else []:
        if isinstance(item, dict) and text(item.get("text")):
            phrase = {"text": text(item["text"], 200), "translation": text(item.get("translation"), 200)}
            if text(item.get("romanization")):
                phrase["romanization"] = text(item["romanization"], 300)
            out.append(phrase)
    return out[:limit]


def strings(items, limit: int) -> list[str]:
    return [text(s, 300) for s in (items if isinstance(items, list) else []) if text(s)][:limit]

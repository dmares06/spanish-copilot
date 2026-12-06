"""
Spanish Copilot — backend server.

Serves the frontend and these JSON endpoints:
  GET  /api/scenarios  — scenario catalog, categories, countries, levels
  POST /api/chat       — one turn of the role-play (AI answers in character)
  POST /api/hints      — suggestions for what the learner could say next
  POST /api/feedback   — end-of-scene coaching summary

The server is stateless: the browser sends the conversation so far with each request.
"""
import json
import os
from pathlib import Path
from typing import Literal

import httpx
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from scenarios import (
    CATEGORIES,
    COUNTRIES,
    LEVELS,
    SCENARIOS,
    SURVIVAL_PHRASES,
    build_feedback_prompt,
    build_hints_prompt,
    build_roleplay_prompt,
    custom_scenario,
    get_scenario,
)

# ── Config ───────────────────────────────────────────────────────────────────
BASE = Path(__file__).parent.parent
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

app = FastAPI(title="Spanish Copilot")
app.add_middleware(GZipMiddleware, minimum_size=2000)

CATEGORY_PHRASES = {c["id"]: c["phrases"] for c in CATEGORIES}


def phrase_sheet(scenario: dict) -> list[dict]:
    """The cheat sheet for a scenario: its own, its category's, or the survival phrases."""
    return scenario.get("phrases") or CATEGORY_PHRASES.get(scenario["category"]) or SURVIVAL_PHRASES


# ── Request models ───────────────────────────────────────────────────────────
class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class SceneRequest(BaseModel):
    scenario_id: str
    custom: str = Field("", max_length=600)
    country: str = "cr"
    level: str = "beginner"
    history: list[Turn] = Field(default_factory=list, max_length=80)


class ChatRequest(SceneRequest):
    text: str = Field("", max_length=1000)
    goals_done: list[int] = Field(default_factory=list, max_length=20)


# ── LLM ──────────────────────────────────────────────────────────────────────
async def query_llm(messages: list[dict], max_tokens: int = 500) -> str:
    """Send a chat completion to OpenRouter and return the raw text."""
    if not OPENROUTER_API_KEY:
        raise HTTPException(503, "OPENROUTER_API_KEY is not set. Add it to .env and restart the server.")

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "X-Title": "Spanish Copilot",
    }
    payload = {
        "model": OPENROUTER_MODEL,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(OPENROUTER_URL, headers=headers, json=payload)
            if response.status_code == 400:
                # Some models don't support JSON mode; the prompt still asks for JSON.
                payload.pop("response_format")
                response = await client.post(OPENROUTER_URL, headers=headers, json=payload)
    except httpx.HTTPError as e:
        raise HTTPException(502, f"Could not reach the AI service: {e.__class__.__name__}")

    if response.status_code in (401, 403):
        raise HTTPException(502, "The AI service rejected the API key. Check OPENROUTER_API_KEY.")
    if response.status_code == 402:
        raise HTTPException(502, "The OpenRouter account is out of credits.")
    if response.status_code >= 400:
        raise HTTPException(502, f"The AI service returned an error ({response.status_code}).")

    try:
        return response.json()["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(502, "The AI service returned an unexpected response.")


def parse_json_object(raw: str) -> dict | None:
    """Parse a JSON object out of a model response, tolerating code fences and stray text."""
    start, end = raw.find("{"), raw.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        data = json.loads(raw[start:end + 1])
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def clean_phrases(items, limit: int) -> list[dict]:
    """Keep only well-formed {es, en} pairs."""
    out = []
    if isinstance(items, list):
        for item in items:
            if isinstance(item, dict) and isinstance(item.get("es"), str) and item["es"].strip():
                out.append({"es": item["es"].strip(), "en": str(item.get("en") or "").strip()})
    return out[:limit]


def clean_strings(items, limit: int) -> list[str]:
    if not isinstance(items, list):
        return []
    return [s.strip() for s in items if isinstance(s, str) and s.strip()][:limit]


def resolve(req: SceneRequest) -> tuple[dict, dict, dict]:
    """Look up the scenario, country and level for a request."""
    if req.scenario_id == "custom":
        if not req.custom.strip():
            raise HTTPException(400, "Describe the situation you want to practice.")
        scenario = custom_scenario(req.custom.strip())
    else:
        scenario = get_scenario(req.scenario_id)
        if not scenario:
            raise HTTPException(404, "Unknown scenario.")
    country = COUNTRIES.get(req.country) or COUNTRIES["cr"]
    level = LEVELS.get(req.level) or LEVELS["beginner"]
    return scenario, country, level


# ── API routes ───────────────────────────────────────────────────────────────
@app.get("/api/health")
async def health():
    return {"status": "ok", "llm_configured": bool(OPENROUTER_API_KEY), "model": OPENROUTER_MODEL}


@app.get("/api/scenarios")
async def list_scenarios():
    return {
        "categories": CATEGORIES,
        "scenarios": SCENARIOS,
        "countries": [
            {"id": cid, "name": c["name"], "flag": c["flag"], "lang": c["lang"]}
            for cid, c in COUNTRIES.items()
        ],
        "levels": [
            {"id": lid, "name": l["name"], "tts_rate": l["tts_rate"]}
            for lid, l in LEVELS.items()
        ],
        "survival_phrases": SURVIVAL_PHRASES,
        "llm_configured": bool(OPENROUTER_API_KEY),
    }


@app.post("/api/chat")
async def chat(req: ChatRequest):
    """One turn: the learner said `text`; the character answers.

    With an empty `text` and empty history, the character opens the scene
    (used for custom scenarios, which have no scripted opening line).
    """
    scenario, country, level = resolve(req)
    text = req.text.strip()
    if not text and req.history:
        raise HTTPException(400, "Empty message.")

    messages = [{"role": "system", "content": build_roleplay_prompt(scenario, country, level)}]
    for turn in req.history:
        # Assistant turns go back in the same JSON shape the model is asked to produce.
        content = json.dumps({"reply": turn.content}, ensure_ascii=False) if turn.role == "assistant" else turn.content
        messages.append({"role": turn.role, "content": content})
    messages.append({
        "role": "user",
        "content": text or "(The learner has just arrived. Begin the scene with your opening line.)",
    })

    raw = await query_llm(messages)
    data = parse_json_object(raw)
    if data is None:
        # Model ignored the format: treat the whole response as the spoken line.
        data = {"reply": raw}

    reply = str(data.get("reply") or "").strip()
    if not reply:
        raise HTTPException(502, "The AI service returned an empty reply. Try again.")

    n_goals = len(scenario["goals"])
    goals = {g for g in req.goals_done if 1 <= g <= n_goals}
    if isinstance(data.get("goals_done"), list):
        goals |= {g for g in data["goals_done"] if isinstance(g, int) and not isinstance(g, bool) and 1 <= g <= n_goals}

    correction = data.get("correction")
    if not isinstance(correction, str) or not correction.strip() or not text:
        correction = None

    return {
        "reply": reply,
        "translation": str(data.get("translation") or "").strip(),
        "correction": correction.strip() if correction else None,
        "goals_done": sorted(goals),
        "hints": clean_phrases(data.get("hints"), 3) or phrase_sheet(scenario)[:3],
        "done": data.get("done") is True,
    }


@app.post("/api/hints")
async def hints(req: SceneRequest):
    """Three things the learner could say next. Used when a scene has no scripted starter hints."""
    scenario, country, level = resolve(req)
    transcript = "\n".join(
        f"{'LEARNER' if t.role == 'user' else 'OTHER'}: {t.content}" for t in req.history
    ) or "(The conversation has not started yet.)"
    raw = await query_llm(
        [
            {"role": "system", "content": build_hints_prompt(scenario, country, level)},
            {"role": "user", "content": transcript},
        ],
        max_tokens=250,
    )
    data = parse_json_object(raw) or {}
    return {"hints": clean_phrases(data.get("hints"), 3) or phrase_sheet(scenario)[:3]}


@app.post("/api/feedback")
async def feedback(req: SceneRequest):
    """Coaching summary for a finished scene."""
    scenario, country, level = resolve(req)
    if not any(t.role == "user" for t in req.history):
        raise HTTPException(400, "Nothing to review yet.")

    transcript = "\n".join(
        f"{'LEARNER' if t.role == 'user' else 'OTHER'}: {t.content}" for t in req.history
    )
    raw = await query_llm(
        [
            {"role": "system", "content": build_feedback_prompt(scenario, country, level)},
            {"role": "user", "content": transcript},
        ],
        max_tokens=700,
    )
    data = parse_json_object(raw)
    if data is None:
        raise HTTPException(502, "The AI service returned an unreadable review. Try again.")

    improve = []
    if isinstance(data.get("improve"), list):
        for item in data["improve"][:3]:
            if isinstance(item, dict) and isinstance(item.get("better"), str) and item["better"].strip():
                improve.append({
                    "said": str(item.get("said") or "").strip(),
                    "better": item["better"].strip(),
                    "why": str(item.get("why") or "").strip(),
                })

    return {
        "summary": str(data.get("summary") or "").strip(),
        "went_well": clean_strings(data.get("went_well"), 3),
        "improve": improve,
        "phrases": clean_phrases(data.get("phrases"), 4),
    }


# ── Frontend ─────────────────────────────────────────────────────────────────
@app.get("/")
async def serve_index():
    return FileResponse(BASE / "frontend" / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=BASE / "frontend" / "static"), name="static")


# ── Main ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    host = os.environ.get("HOST", "0.0.0.0")

    if not OPENROUTER_API_KEY:
        print("⚠️  OPENROUTER_API_KEY not set. Conversations won't work until it is.")
        print("   export OPENROUTER_API_KEY='sk-...'")
        print()

    print(f"🎙️  Spanish Copilot on http://localhost:{port}")
    print(f"🤖  Model: {OPENROUTER_MODEL}")
    print(f"🎬  {len(SCENARIOS)} scenarios loaded")
    print()

    uvicorn.run(app, host=host, port=port, log_level="info")

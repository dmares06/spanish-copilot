"""
Copiloto — API server.

  GET  /health
  GET  /v1/catalog          scenarios, categories, languages, levels (public)
  POST /v1/scenes/start     localize the character and get the opening line, hints and cheat sheet
  POST /v1/scenes/turn      the learner said something; the character answers
  POST /v1/scenes/hints     what the learner could say next
  POST /v1/scenes/review    coaching summary after the scene
  POST /v1/transcribe       speech recording -> text
  DELETE /v1/account        delete the caller's account and saved progress

The server keeps no conversation state: the app sends the conversation so far with each request.
"""
import json
import os
from typing import Literal

import uvicorn
from fastapi import Depends, FastAPI, Form, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, Field

import llm
import prompts
import speech
from config import settings
from languages import LANGUAGES, LEVELS, get_country
from packs import load_catalog
from security import delete_account, limiter, rate_limited_user

CATEGORIES, SCENARIOS = load_catalog()
SCENARIO_BY_ID = {s["id"]: s for s in SCENARIOS}

app = FastAPI(title="Copiloto API", docs_url=None if settings.env == "production" else "/docs", redoc_url=None)
app.add_middleware(GZipMiddleware, minimum_size=2000)
if settings.cors_origins:
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins),
                       allow_methods=["GET", "POST", "DELETE"], allow_headers=["Authorization", "Content-Type"])


# ── Requests ─────────────────────────────────────────────────────────────────
class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class SceneRequest(BaseModel):
    scenario_id: str = Field(max_length=40)          # a catalog id, or "custom"
    custom: str = Field("", max_length=600)          # the learner's own situation
    language: str = Field("es", max_length=8)
    country: str = Field("", max_length=4)
    level: str = Field("beginner", max_length=20)
    name: str = Field("", max_length=40, pattern=r'^[^\n\r"{}<>]*$')   # character name from /start
    history: list[Turn] = Field(default_factory=list, max_length=80)


class TurnRequest(SceneRequest):
    text: str = Field(min_length=1, max_length=1000)
    goals_done: list[int] = Field(default_factory=list, max_length=20)


def scene_from(req: SceneRequest) -> prompts.Scene:
    """Validate a request's scenario, language, country and level."""
    if req.scenario_id == "custom":
        scenario = None
        if not req.custom.strip():
            raise HTTPException(400, "Describe the situation you want to practice.")
    else:
        scenario = SCENARIO_BY_ID.get(req.scenario_id)
        if not scenario:
            raise HTTPException(404, "Unknown scenario.")
    language = LANGUAGES.get(req.language)
    if not language:
        raise HTTPException(404, "Unknown language.")
    country = get_country(language, req.country) or language["countries"][0]
    level = LEVELS.get(req.level) or LEVELS["beginner"]
    name = req.name.strip() or (scenario["character"].split(",")[0] if scenario else "your conversation partner")
    return prompts.Scene(scenario, req.custom.strip(), language, country, level, name)


def transcript(history: list[Turn]) -> str:
    return "\n".join(f"{'LEARNER' if t.role == 'user' else 'OTHER'}: {t.content}" for t in history)


# ── Routes ───────────────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/v1/catalog")
async def catalog(response: Response):
    response.headers["Cache-Control"] = "public, max-age=3600"
    return {
        "categories": CATEGORIES,
        "scenarios": SCENARIOS,
        "languages": [
            {k: lang[k] for k in ("code", "name", "native", "script", "countries")}
            for lang in LANGUAGES.values()
        ],
        "levels": [{"id": lid, "name": l["name"], "speech_rate": l["speech_rate"]} for lid, l in LEVELS.items()],
    }


# Openings for catalog scenes are the same for everyone, so they are generated once and reused.
_start_cache: dict[tuple, dict] = {}
_START_CACHE_MAX = 20_000


@app.post("/v1/scenes/start")
async def start(req: SceneRequest, user: str = Depends(rate_limited_user)):
    scene = scene_from(req)
    key = (req.scenario_id, scene.language["code"], scene.country["id"], req.level)
    if scene.scenario and key in _start_cache:
        return _start_cache[key]

    limiter.use_turn(user)
    raw = await llm.complete(prompts.start_prompt(scene), [{"role": "user", "content": "Begin."}], max_tokens=700)
    data = llm.parse_object(raw) or {}
    opening = llm.phrases([{
        "text": data.get("opening"), "translation": data.get("translation"), "romanization": data.get("romanization"),
    }], 1)
    if not opening:
        raise HTTPException(502, "Couldn't set up the scene. Try again.")

    result = {
        "name": llm.text(data.get("name"), 40) or scene.name,
        "opening": opening[0],
        "hints": llm.phrases(data.get("hints"), 3),
        "phrases": llm.phrases(data.get("phrases"), 6),
    }
    if scene.scenario and len(_start_cache) < _START_CACHE_MAX:
        _start_cache[key] = result
    return result


@app.post("/v1/scenes/turn")
async def turn(req: TurnRequest, user: str = Depends(rate_limited_user)):
    scene = scene_from(req)
    limiter.use_turn(user)

    # Assistant turns go back in the same JSON shape the model is asked to produce.
    messages = [
        {"role": t.role, "content": json.dumps({"reply": t.content}, ensure_ascii=False) if t.role == "assistant" else t.content}
        for t in req.history
    ]
    messages.append({"role": "user", "content": req.text.strip()})

    raw = await llm.complete(prompts.turn_prompt(scene), messages)
    # If the model ignored the format, treat the whole response as the spoken line.
    data = llm.parse_object(raw) or {"reply": raw}
    reply = llm.phrases([{
        "text": data.get("reply"), "translation": data.get("translation"), "romanization": data.get("romanization"),
    }], 1)
    if not reply:
        raise HTTPException(502, "No reply came back. Try again.")

    goal_count = len(scene.goals)
    reported = data.get("goals_done") if isinstance(data.get("goals_done"), list) else []
    goals = {g for g in [*req.goals_done, *reported] if type(g) is int and 1 <= g <= goal_count}

    return {
        "reply": reply[0],
        "correction": llm.text(data.get("correction"), 300) or None,
        "goals_done": sorted(goals),
        "hints": llm.phrases(data.get("hints"), 3),
        "done": data.get("done") is True,
    }


@app.post("/v1/scenes/hints")
async def hints(req: SceneRequest, user: str = Depends(rate_limited_user)):
    scene = scene_from(req)
    limiter.use_turn(user)
    content = transcript(req.history) or "(The conversation has not started yet.)"
    raw = await llm.complete(prompts.hints_prompt(scene), [{"role": "user", "content": content}], max_tokens=300)
    return {"hints": llm.phrases((llm.parse_object(raw) or {}).get("hints"), 3)}


@app.post("/v1/scenes/review")
async def review(req: SceneRequest, user: str = Depends(rate_limited_user)):
    scene = scene_from(req)
    if not any(t.role == "user" for t in req.history):
        raise HTTPException(400, "Nothing to review yet.")
    limiter.use_turn(user)

    raw = await llm.complete(prompts.review_prompt(scene), [{"role": "user", "content": transcript(req.history)}], max_tokens=700)
    data = llm.parse_object(raw)
    if data is None:
        raise HTTPException(502, "The review couldn't be read. Try again.")

    improve = [
        {"said": llm.text(i.get("said"), 300), "better": llm.text(i["better"], 300), "why": llm.text(i.get("why"), 300)}
        for i in (data.get("improve") if isinstance(data.get("improve"), list) else [])
        if isinstance(i, dict) and llm.text(i.get("better"))
    ][:3]
    return {
        "summary": llm.text(data.get("summary")),
        "went_well": llm.strings(data.get("went_well"), 3),
        "improve": improve,
        "phrases": llm.phrases(data.get("phrases"), 4),
    }


@app.post("/v1/transcribe")
async def transcribe(audio: UploadFile, language: str = Form(max_length=8), user: str = Depends(rate_limited_user)):
    if language not in LANGUAGES:
        raise HTTPException(404, "Unknown language.")
    return {"text": await speech.transcribe(audio, language)}


@app.delete("/v1/account")
async def account(user: str = Depends(rate_limited_user)):
    await delete_account(user)
    return {"deleted": True}


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    print(f"Copiloto API on http://localhost:{port}  ({len(SCENARIOS)} scenarios, {len(LANGUAGES)} languages, "
          f"auth {'on' if settings.auth_enabled else 'OFF (development)'})")
    uvicorn.run(app, host=os.environ.get("HOST", "0.0.0.0"), port=port)

"""
Spanish Copilot — Backend Server
Combines Opal-style AI mini-app with VibeVoice voice AI + stage system
"""
import os
import json
import asyncio
import traceback
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import uvicorn

from images import find_image, images_enabled
from tutor import (
    STAGES,
    MISSIONS,
    get_conversation_topics,
    get_user_stage,
    get_stage_progress,
    build_stage_prompt,
    build_tutor_prompt,
    build_mission_prompt,
    get_mission,
    mission_tag,
    parse_mission_reply,
    parse_image_words,
    image_tag,
    strip_mission_tags,
    IMAGE_PROMPT,
    TOPIC_STAGES,
)

# ── Config ──────────────────────────────────────────────────────────────────────
BASE = Path(__file__).parent.parent
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")
VIBEVOICE_URL = os.environ.get("VIBEVOICE_URL", "")
SAMPLE_RATE = 24_000

app = FastAPI(title="Spanish Copilot")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ── In-memory conversation state ────────────────────────────────────────────────
class Session:
    def __init__(self):
        self.spanish_only = False
        self.mission = None            # active mission dict, or None
        self.mission_done = set()      # achieved objective numbers (1-based)
        self.missions_completed = set()
        self.pictured_words = set()    # words already shown with a picture
        self.messages = [{"role": "system", "content": build_tutor_prompt(False)}]
        self.topic_index = 0
        self.topic_slug = "presentaciones"
        self.seen_words = set()
        self.conversation_count = 0
        self.topics_completed = set()
        self.current_stage_id = 1
        self._update_stage_prompt()

    def _update_stage_prompt(self):
        """Rebuild the system prompt with stage instructions."""
        stage = get_user_stage(self.conversation_count, len(self.seen_words), len(self.topics_completed))
        self.current_stage_id = stage["id"]
        topic = get_conversation_topics()[self.topic_index]["title"] if self.topic_index < len(get_conversation_topics()) else None
        stage_instr = build_stage_prompt(stage, topic)

        mission_instr = build_mission_prompt(self.mission, self.mission_done) if self.mission else ""

        # Replace the system prompt — base (language mode) + stage + active mission
        self.messages[0] = {
            "role": "system",
            "content": build_tutor_prompt(self.spanish_only) + stage_instr + mission_instr + IMAGE_PROMPT
        }

    def start_mission(self, mission: dict):
        """Begin a role-play mission with a clean conversation (progress is kept)."""
        self.mission = mission
        self.mission_done = set()
        for i, topic in enumerate(get_conversation_topics()):
            if topic["name"] == mission["topic"]:
                self.topic_index = i
                self.topic_slug = topic["name"]
        self.messages = [self.messages[0]]
        self._update_stage_prompt()
        # The scripted opening line carries the progress tag so the model keeps emitting it.
        self.messages.append({
            "role": "assistant",
            "content": f"{mission['opening']}\n{image_tag()}\n{mission_tag(self.mission_done)}",
        })

    def end_mission(self):
        """Leave mission mode and drop the hidden progress tags from the history."""
        self.mission = None
        self.mission_done = set()
        for message in self.messages[1:]:
            if message["role"] == "assistant":
                message["content"] = strip_mission_tags(message["content"])
        self._update_stage_prompt()

    def mission_status(self) -> Optional[dict]:
        if not self.mission:
            return None
        m = self.mission
        objectives = [
            {"es": obj["es"], "en": obj["en"], "done": i in self.mission_done}
            for i, obj in enumerate(m["objectives"], start=1)
        ]
        return {
            "slug": m["slug"],
            "title": m["title"],
            "emoji": m["emoji"],
            "scene": m["scene"],
            "scene_en": m["scene_en"],
            "image_query": m["image_query"],
            "objectives": objectives,
            "completed": all(obj["done"] for obj in objectives),
        }

    def get_stage(self) -> dict:
        return get_user_stage(self.conversation_count, len(self.seen_words), len(self.topics_completed))

    def get_progress(self) -> dict:
        stage = self.get_stage()
        return get_stage_progress(stage, self.conversation_count, len(self.seen_words), len(self.topics_completed))

sessions: dict[str, Session] = {}

def get_or_create_session(session_id: str) -> Session:
    if session_id not in sessions:
        sessions[session_id] = Session()
    return sessions[session_id]

# ── Models ──────────────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    text: str
    session_id: str = "default"
    spanish_only: bool = False

class MissionRequest(BaseModel):
    slug: Optional[str] = None   # None leaves the current mission
    session_id: str = "default"
    spanish_only: bool = False

class ChatResponse(BaseModel):
    reply: str
    correction: Optional[str] = None
    new_words: list[str] = []
    topic: Optional[str] = None
    stage: Optional[dict] = None
    progress: Optional[dict] = None
    mission: Optional[dict] = None
    missions_completed: int = 0
    images: list[dict] = []

# ── LLM Tutor ───────────────────────────────────────────────────────────────────
async def query_llm(messages: list[dict]) -> str:
    if not OPENROUTER_API_KEY:
        return "Error: OPENROUTER_API_KEY no configurada. Por favor, configura la variable de entorno."

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://spanish-copilot.app",
        "X-Title": "Spanish Copilot",
    }

    payload = {
        "model": OPENROUTER_MODEL,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 500,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
        )
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]

# ── API Routes ──────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    return {"status": "ok", "vibevoice": bool(VIBEVOICE_URL), "images": images_enabled()}

@app.get("/api/stage")
async def get_stage_info(session_id: str = "default"):
    """Get the user's current stage and progress."""
    session = get_or_create_session(session_id)
    return {
        "stage": session.get_stage(),
        "progress": session.get_progress(),
        "conversations": session.conversation_count,
        "words_learned": len(session.seen_words),
        "topics_completed": len(session.topics_completed),
        "all_stages": [
            {
                "id": s["id"],
                "name": s["name"],
                "title": s["title"],
                "emoji": s["emoji"],
                "description": s["description"],
            }
            for s in STAGES
        ],
    }

@app.post("/api/chat")
async def chat(req: ChatRequest):
    session = get_or_create_session(req.session_id)
    session.spanish_only = req.spanish_only

    # Track user message
    session.messages.append({"role": "user", "content": req.text})

    # Update stage before responding
    session._update_stage_prompt()

    # Get response from LLM
    raw_reply = await query_llm(session.messages)

    # Split off the hidden tags (pictures, mission progress); they are never shown or spoken
    objective_count = len(session.mission["objectives"]) if session.mission else 0
    reply, achieved = parse_mission_reply(raw_reply, objective_count)
    tagged_words = parse_image_words(raw_reply)
    images = [w for w in tagged_words if w["word"].lower() not in session.pictured_words]
    session.pictured_words.update(w["word"].lower() for w in images)

    # Track assistant response (tags kept in the history so the model keeps emitting them)
    history_reply = f"{reply}\n{image_tag(tagged_words)}"
    mission_status = None
    if session.mission:
        session.mission_done |= achieved
        session.messages.append({
            "role": "assistant",
            "content": f"{history_reply}\n{mission_tag(session.mission_done)}",
        })
        mission_status = session.mission_status()
        if mission_status["completed"]:
            session.missions_completed.add(session.mission["slug"])
            session.end_mission()
    else:
        session.messages.append({"role": "assistant", "content": history_reply})

    # Extract new words
    new_words = []
    for word in reply.lower().split():
        word = word.strip(".,!?¿¡:;\"'()[]{}")
        if word and word not in session.seen_words and len(word) > 3:
            session.seen_words.add(word)
            if len(new_words) < 3:
                new_words.append(word)

    session.conversation_count += 1

    # Mark current topic as completed if enough conversation
    session.topics_completed.add(session.topic_slug)

    # Get stage info
    stage = session.get_stage()
    progress = session.get_progress()

    # Check if user just levelled up
    previous_stage_id = session.current_stage_id
    session._update_stage_prompt()
    new_stage_id = session.current_stage_id

    topic_title = get_conversation_topics()[session.topic_index % len(get_conversation_topics())]["title"]

    return ChatResponse(
        reply=reply,
        new_words=list(set(new_words)),
        topic=topic_title,
        stage={
            "id": stage["id"],
            "name": stage["name"],
            "title": stage["title"],
            "emoji": stage["emoji"],
            "description": stage["description"],
            "just_leveled_up": new_stage_id > previous_stage_id,
        },
        progress=progress,
        mission=mission_status,
        missions_completed=len(session.missions_completed),
        images=images,
    )

@app.post("/api/reset")
async def reset_session(session_id: str = "default"):
    sessions[session_id] = Session()
    return {"status": "reset"}

@app.get("/api/topics")
async def get_topics():
    topics = get_conversation_topics()
    return [
        {
            "slug": t["name"],
            "title": t["title"],
            "level": t["level"],
            "focus": t["focus"],
            "stage": TOPIC_STAGES.get(t["name"], 1),
        }
        for t in topics
    ]

@app.post("/api/topic")
async def set_topic(topic_slug: str, session_id: str = "default"):
    topics = get_conversation_topics()
    for i, t in enumerate(topics):
        if t["name"] == topic_slug:
            session = get_or_create_session(session_id)
            session.topic_index = i
            session.topic_slug = topic_slug
            session.messages.append({
                "role": "system",
                "content": f"Tema de conversación actual: {t['title']}. {t['prompt']}"
            })
            session._update_stage_prompt()
            return {"status": "ok", "topic": t["title"]}
    return {"status": "error", "message": "Topic not found"}

# ── Missions (task-based role-play) ─────────────────────────────────────────────
@app.get("/api/missions")
async def list_missions(session_id: str = "default"):
    session = get_or_create_session(session_id)
    return [
        {
            "slug": m["slug"],
            "title": m["title"],
            "emoji": m["emoji"],
            "stage": m["stage"],
            "scene": m["scene"],
            "scene_en": m["scene_en"],
            "completed": m["slug"] in session.missions_completed,
        }
        for m in MISSIONS
    ]

@app.post("/api/mission")
async def set_mission(req: MissionRequest):
    """Start a mission (slug given) or leave the current one (slug omitted)."""
    session = get_or_create_session(req.session_id)
    session.spanish_only = req.spanish_only

    if req.slug is None:
        session.end_mission()
        return {"status": "ok", "mission": None}

    mission = get_mission(req.slug)
    if not mission:
        return {"status": "error", "message": "Mission not found"}
    if mission["stage"] > session.get_stage()["id"]:
        return {"status": "error", "message": "Mission locked"}

    session.start_mission(mission)
    return {"status": "ok", "mission": session.mission_status(), "opening": mission["opening"]}

# ── Pictures ────────────────────────────────────────────────────────────────────
@app.get("/api/image")
async def get_image(q: str):
    """Stock photo for a search term; {"image": null} when there is none (emoji fallback)."""
    return {"image": await find_image(q)}

# ── VibeVoice TTS WebSocket ────────────────────────────────────────────────────
@app.websocket("/api/tts")
async def tts_websocket(ws: WebSocket):
    await ws.accept()
    if VIBEVOICE_URL:
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream(
                    "GET",
                    f"{VIBEVOICE_URL}/stream",
                    params={"text": ws.query_params.get("text", "")},
                ) as response:
                    async for chunk in response.aiter_bytes():
                        await ws.send_bytes(chunk)
        except Exception as e:
            await ws.send_text(json.dumps({"type": "error", "message": str(e)}))
    else:
        await ws.send_text(json.dumps({"type": "no-vibevoice", "message": "Using browser TTS fallback"}))
    await ws.close()

# ── Serve Frontend ──────────────────────────────────────────────────────────────
@app.get("/")
async def serve_index():
    return FileResponse(BASE / "frontend" / "index.html")

@app.get("/{path:path}")
async def serve_static(path: str):
    file_path = BASE / "frontend" / path
    if file_path.exists() and file_path.is_file():
        return FileResponse(file_path)
    return FileResponse(BASE / "frontend" / "index.html")

# ── Main ────────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    host = os.environ.get("HOST", "0.0.0.0")

    if not OPENROUTER_API_KEY:
        print("⚠️  OPENROUTER_API_KEY not set. The LLM tutor won't work.")
        print("   Set it in your environment: export OPENROUTER_API_KEY='sk-...'")
        print()

    print(f"🎙️  Spanish Copilot starting on http://{host}:{port}")
    print(f"📚  Using OpenRouter model: {OPENROUTER_MODEL}")
    print(f"🌱  Stage system: 5 levels active")
    if images_enabled():
        print("🖼️  Pictures: Pexels stock photos")
    else:
        print("🖼️  Pictures: emoji only (set PEXELS_API_KEY for stock photos)")
    if VIBEVOICE_URL:
        print(f"🔊  VibeVoice TTS: {VIBEVOICE_URL}")
    else:
        print("🔊  VibeVoice TTS: not configured (using browser TTS fallback)")
    print()

    uvicorn.run(app, host=host, port=port, log_level="info")
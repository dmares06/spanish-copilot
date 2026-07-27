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

from tutor import (
    TUTOR_SYSTEM_PROMPT,
    STAGES,
    get_conversation_topics,
    get_user_stage,
    get_stage_progress,
    build_stage_prompt,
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
        self.base_prompt = TUTOR_SYSTEM_PROMPT
        self.messages = [{"role": "system", "content": self.base_prompt}]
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

        # Replace the system prompt — keep base + stage instructions
        self.messages[0] = {
            "role": "system",
            "content": self.base_prompt + stage_instr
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

class ChatResponse(BaseModel):
    reply: str
    correction: Optional[str] = None
    new_words: list[str] = []
    topic: Optional[str] = None
    stage: Optional[dict] = None
    progress: Optional[dict] = None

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
    return {"status": "ok", "vibevoice": bool(VIBEVOICE_URL)}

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

    # Track user message
    session.messages.append({"role": "user", "content": req.text})

    # Update stage before responding
    session._update_stage_prompt()

    # Get response from LLM
    reply = await query_llm(session.messages)

    # Track assistant response
    session.messages.append({"role": "assistant", "content": reply})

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
    if VIBEVOICE_URL:
        print(f"🔊  VibeVoice TTS: {VIBEVOICE_URL}")
    else:
        print("🔊  VibeVoice TTS: not configured (using browser TTS fallback)")
    print()

    uvicorn.run(app, host=host, port=port, log_level="info")
"""Speech recognition: the app uploads a short recording, we return what was said."""
import httpx
from fastapi import HTTPException, UploadFile

from config import settings

MAX_AUDIO_BYTES = 4 * 1024 * 1024   # about a minute of compressed speech, with headroom


async def transcribe(audio: UploadFile, language_code: str) -> str:
    if not settings.stt_api_key:
        raise HTTPException(503, "Speech recognition is not configured.")
    if not (audio.content_type or "").startswith(("audio/", "video/mp4", "video/webm")):
        raise HTTPException(415, "Unsupported audio format.")

    data = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "That recording is too long. Keep it under a minute.")
    if not data:
        raise HTTPException(400, "The recording was empty.")

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{settings.stt_base_url}/audio/transcriptions",
                headers={"Authorization": f"Bearer {settings.stt_api_key}"},
                files={"file": (audio.filename or "speech.m4a", data, audio.content_type)},
                # Naming the language stops the model from "hearing" the learner's native language.
                data={"model": settings.stt_model, "language": language_code, "response_format": "json", "temperature": "0"},
            )
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach speech recognition. Try again.")

    if response.status_code >= 400:
        print(f"STT error {response.status_code}: {response.text[:300]}")
        raise HTTPException(502, "Speech recognition is unavailable. Try again, or type instead.")
    try:
        return str(response.json()["text"]).strip()
    except (KeyError, TypeError, ValueError):
        raise HTTPException(502, "Speech recognition returned an unexpected response.")

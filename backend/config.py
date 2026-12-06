"""Settings, read once from the environment."""
import os
from dataclasses import dataclass


def _int(name: str, default: int) -> int:
    return int(os.environ.get(name, default))


@dataclass(frozen=True)
class Settings:
    # "production" refuses to start without authentication configured.
    env: str = os.environ.get("APP_ENV", "development")

    # Conversation model (any OpenAI-compatible chat API; OpenRouter by default).
    llm_api_key: str = os.environ.get("OPENROUTER_API_KEY", "")
    llm_base_url: str = os.environ.get("LLM_BASE_URL", "https://openrouter.ai/api/v1")
    llm_model: str = os.environ.get("LLM_MODEL", "openai/gpt-4o-mini")

    # Speech recognition (any OpenAI-compatible /audio/transcriptions API).
    # Whisper covers every language in the app; Parakeet v3 is an option for European languages.
    stt_api_key: str = os.environ.get("STT_API_KEY", "")
    stt_base_url: str = os.environ.get("STT_BASE_URL", "https://api.groq.com/openai/v1")
    stt_model: str = os.environ.get("STT_MODEL", "whisper-large-v3-turbo")

    # Authentication: Supabase issues the tokens, this server verifies them.
    # Set SUPABASE_URL (asymmetric keys, verified via JWKS) or SUPABASE_JWT_SECRET (legacy HS256).
    supabase_url: str = os.environ.get("SUPABASE_URL", "").rstrip("/")
    supabase_jwt_secret: str = os.environ.get("SUPABASE_JWT_SECRET", "")
    # Server-only key, used for one thing: deleting an account when its owner asks.
    supabase_service_key: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

    # Abuse limits, per user.
    requests_per_minute: int = _int("REQUESTS_PER_MINUTE", 30)
    turns_per_day: int = _int("TURNS_PER_DAY", 300)

    # Browser origins allowed to call the API (native apps don't need this).
    cors_origins: tuple[str, ...] = tuple(o for o in os.environ.get("CORS_ORIGINS", "").split(",") if o)

    @property
    def auth_enabled(self) -> bool:
        return bool(self.supabase_url or self.supabase_jwt_secret)


settings = Settings()

if settings.env == "production" and not settings.auth_enabled:
    raise RuntimeError("APP_ENV=production requires SUPABASE_URL or SUPABASE_JWT_SECRET.")

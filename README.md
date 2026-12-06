# 🗣️ Copiloto Español — practice real conversations out loud

A voice role-play partner for Spanish. Pick a real-life situation (grocery store, taxi, restaurant…),
and the AI plays the local person you'd be talking to. You speak, they answer in Spanish, and
hints pop up on screen whenever you're stuck.

## How it works

1. **Pick where you are and your level** — Costa Rica, Mexico, Colombia, Spain or Argentina; beginner to advanced. The character uses that country's vocabulary, manners and currency.
2. **Pick a scenario** — each one sets the scene and gives you a short checklist of things to get done.
3. **Talk** — tap the mic and speak. The character answers out loud, in character, in Spanish.
4. **Get help when you need it**
   - 💡 **Hint** — three things you could say next, with English meanings. Tap one to hear it.
   - 📖 **Useful phrases** — a cheat sheet for the situation.
   - 🌐 **English** / 🐢 **Slow** — under each thing they say.
   - ✏️ Coaching notes appear under your own lines when you make a mistake that matters.
5. **Review** — when you finish (or tap *End & review*), you get what went well, what to say better next time, and phrases worth memorizing.

### Scenarios

| Category | Scenarios |
|---|---|
| Food & drink | Ordering at a restaurant · Getting a coffee |
| Shopping & errands | At the grocery store · At the pharmacy · Bargaining at a market |
| Getting around | Taking a taxi · Asking for directions · Buying a bus ticket |
| Travel & people | Checking into a hotel · Meeting someone new |
| Your own | Describe any situation in a sentence and the AI builds the scene |

## Quick start

```bash
./run.sh
```

The script asks for an **OpenRouter API key** the first time (https://openrouter.ai/keys), saves it to
`.env`, installs dependencies in a virtualenv and starts the server at **http://localhost:8080**.

Use **Chrome, Edge or Safari** — voice input relies on the browser's Web Speech API. In other
browsers you can still type your replies.

### Controls

| Action | How |
|---|---|
| Speak | Tap 🎤 or press **Space**. It sends after a short pause, or tap again to send right away |
| Hint | Tap 💡 or press **H** |
| Type instead | Tap ⌨️ |
| Hands-free | Tick the box under the mic: it listens again automatically after each reply |

## Adding a scenario

Scenarios live in `backend/scenarios.py`. Append a dict to `SCENARIOS`:

```python
{
    "id": "bank",
    "category": "errands",            # one of CATEGORIES
    "emoji": "🏦",
    "title": "Exchanging money at a bank",
    "place": "a bank branch",
    "character": "Pablo, the teller",  # who the AI plays
    "learner_role": "a traveler who needs local currency",
    "intro": "You need cash. You walk up to the counter where Pablo is working.",
    "goals": ["Say you want to exchange dollars", "Ask the exchange rate", "Thank him"],
    "opening": {"es": "Buenos días. ¿En qué le puedo servir?", "en": "Good morning. How can I help you?"},
    "starter_hints": [{"es": "Quiero cambiar dólares.", "en": "I want to exchange dollars."}],
    "phrases": [{"es": "¿A cuánto está el dólar?", "en": "What's the dollar rate?"}],
}
```

Countries and difficulty levels are defined in the same file.

## Architecture

```
Browser (frontend/index.html)            FastAPI (backend/server.py)          OpenRouter
  speech recognition  ──── text ───────▶  POST /api/chat      ───────────▶   LLM plays the
  speech synthesis    ◀─ reply, hints ──  POST /api/feedback  ◀───────────   character
  scenario picker     ◀─────────────────  GET  /api/scenarios
```

- **Frontend**: one HTML file, no build step. Speech in and out use the browser's Web Speech API.
- **Backend**: FastAPI. Stateless — the browser sends the conversation with each request.
- **LLM**: any OpenRouter chat model. Each turn returns the spoken reply, a translation, an optional correction, goal progress and next-step hints as one JSON object.
- **Progress**: completed scenarios and your settings are saved in the browser (localStorage).

## Configuration

| Variable | Default | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | — | **Required** |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` | Model that plays the characters |
| `PORT` | `8080` | Server port |

---

*Built with ❤️ for Antonio. ¡Buena suerte aprendiendo español!*

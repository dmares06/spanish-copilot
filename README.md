# 🗣️ Copiloto Español — practice real conversations out loud

A voice role-play partner for Spanish. Pick a real-life situation (grocery store, taxi, restaurant…),
and the AI plays the local person you'd be talking to. You speak, they answer in Spanish, and
hints pop up on screen whenever you're stuck.

## How it works

1. **Pick where you are and your level** — Costa Rica, Mexico, Colombia, Spain or Argentina; beginner to advanced. The character uses that country's vocabulary, manners and currency.
2. **Pick a situation** — 240+ scenes in 12 categories. Search, filter by category, play the scene of the day, or hit *Surprise me*. You can also describe your own.
3. **Read the briefing** — who you're talking to, what's happening, and your mission checklist.
4. **Talk** — tap the mic and speak. The character answers out loud, in character, in Spanish.
5. **Get help when you need it**
   - 💡 **Hint** — three things you could say next, with English meanings. Tap one to hear it.
   - 📖 **Cheat sheet** — key phrases for the situation.
   - 🌐 **English** / 🐢 **Slow** — under each thing they say.
   - ✏️ Coaching notes appear under your own lines when you make a mistake that matters.
6. **Review** — stars, XP, what went well, what to say better next time, and phrases worth saving.

### What keeps you coming back

- **XP and ranks** — from *Turista* up to *Leyenda*. Each goal earns XP; finishing a scene, skipping hints and harder scenes earn more.
- **Stars** — up to ★★★ per scene (all goals with at most one hint).
- **Day streak** and a **scene of the day** worth bonus XP.
- **Phrasebook** — tap ☆ on any hint or phrase to keep it.

Progress is stored in the browser (localStorage); there are no accounts.

### Categories

Food & drink · Shopping · Getting around · Travel & hotels · Friends & small talk · Adventure & nature ·
Culture & fun · Daily life · Health & emergencies · Dating & romance · Work & study · Tricky situations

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

## Adding scenarios

Scenarios live in `backend/packs/`, one file per category. Add a line to a pack:

```python
S("bank_exchange", "🏦", "👨‍💼", "Exchanging money at a bank", "Pablo, the teller",
  "You need cash. You walk up to the counter where Pablo is working.",
  "Say you want to exchange dollars|Ask the exchange rate|Thank him",
  "Buenos días. ¿En qué le puedo servir?", "Good morning. How can I help you?", 2),
```

The arguments are: id, card emoji, character face, title, who the AI plays, the situation, goals
separated by `|`, the opening line in Spanish and English, and difficulty (1–3).

To add a category, create a new pack file with `CATEGORY`, `PHRASES` and `SCENARIOS` and list it in
`backend/packs/__init__.py`. Countries and levels are in `backend/scenarios.py`.

Run `python -m pytest tests` to check the catalog.

## Architecture

```
Browser (frontend/)                      FastAPI (backend/server.py)          OpenRouter
  speech recognition  ──── text ───────▶  POST /api/chat      ───────────▶   LLM plays the
  speech synthesis    ◀─ reply, hints ──  POST /api/hints     ◀───────────   character
  scenario picker     ◀─────────────────  POST /api/feedback
  XP, stars, streak                       GET  /api/scenarios
```

- **Frontend**: plain HTML, CSS and JS (`frontend/index.html`, `frontend/static/`), no build step. Speech in and out use the browser's Web Speech API.
- **Backend**: FastAPI. Stateless — the browser sends the conversation with each request.
- **LLM**: any OpenRouter chat model. Each turn returns the spoken reply, a translation, an optional correction, goal progress and next-step hints as one JSON object.
- **Progress**: XP, stars, streak, phrasebook and settings are saved in the browser (localStorage).

## Configuration

| Variable | Default | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | — | **Required** |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` | Model that plays the characters |
| `PORT` | `8080` | Server port |

---

*Built with ❤️ for Antonio. ¡Buena suerte aprendiendo español!*

# 🗣️🇪🇸 Copiloto Español — Spanish Voice Tutor

**An AI-powered Spanish tutor that you speak to, using the Tim Ferriss language learning technique.**

Built with inspiration from:
- **Opal** (opal.google.com) — Google's no-code AI mini-app builder concept
- **VibeVoice** (github.com/microsoft/VibeVoice) — Microsoft's open-source frontier voice AI

## 🎯 What It Does

You speak Spanish → the AI tutor responds in Spanish → you learn by doing.

- **🎤 Voice-first**: Hands-free conversation — tap once and talk back and forth, no button per turn (Web Speech API)
- **🧠 Tim Ferriss technique**: 1000 most common words, sentence mining, correction by echo, speak from day one
- **📚 15 curated topics**: From "Presentaciones" to "Planes para el Futuro"
- **🔊 Spanish voice**: Browser TTS (no GPU needed) or optional VibeVoice TTS for better quality
- **💡 Gentle corrections**: The tutor corrects without breaking conversation flow
- **🇪🇸 Spanish-only mode**: A toggle that makes the tutor never use English — it rephrases in simpler Spanish instead of translating (Direct Method)
- **🖼️ Pictures**: New picturable words appear as photo cards under the tutor's reply (tap to hear the word), and each mission gets a scene photo. Uses free Pexels stock photos; falls back to emoji without a key
- **🎯 Missions**: Task-based role-plays (order at a café, haggle at the market, check in to a hotel) with three objectives you tick off by speaking
- **📊 Progress tracking**: Word count, message count, topics mastered

## 🚀 Quick Start

```bash
# 1. Clone / cd into the project
cd ~/spanish-copilot

# 2. Run the start script
./run.sh
```

The script will:
1. Ask for your **OpenRouter API key** (get one at https://openrouter.ai/keys — free credits available)
2. Set up a Python virtual environment
3. Optionally configure **VibeVoice** TTS (skip for browser TTS)
4. Start the server at **http://localhost:8080**

## 🎮 How to Use

| Action | Do This |
|--------|---------|
| **Start a conversation** | Click 🎤 "Hablar" or press **Spacebar** once, then just talk — the mic pauses while the tutor speaks and listens again by itself |
| **End the conversation** | Click again or press **Spacebar** |
| **Give yourself more time** | ⚙️ → "Pausa para responder" sets how long the tutor waits after you stop talking |
| **Replay audio** | Click 🔊 or press **L** |
| **Type instead** | Click ⌨️ or press **T** |
| **Change topic** | Click a topic chip or 📚 to browse all |
| **Start a mission** | Click 🎯 and pick a role-play; "Salir" leaves it |
| **Spanish-only mode** | Click the 🇪🇸 "Solo español" pill, or toggle it in ⚙️ |
| **Reset conversation** | Click 🔄 or press **R** |
| **Settings** | ⚙️ to change language, voice speed, model |

### Keyboard Shortcuts
- `Space` — Toggle recording
- `L` — Replay last response
- `R` — Reset conversation

## 🎙️ VibeVoice Integration (Optional)

For better Spanish voice quality, you can run Microsoft's VibeVoice streaming TTS:

```bash
# 1. Clone VibeVoice
git clone https://github.com/microsoft/VibeVoice.git
cd VibeVoice

# 2. Install & run the streaming server (requires GPU)
pip install -e .
python demo/realtime_model_inference_from_file.py --port 3000

# 3. Set VIBEVOICE_URL in your .env
echo "VIBEVOICE_URL=http://localhost:3000" >> ~/spanish-copilot/.env

# 4. Restart Copiloto Español
cd ~/spanish-copilot && ./run.sh
```

Without VibeVoice, the app uses your browser's built-in Web Speech API for TTS — works on any device, no GPU needed.

## 🧠 The Tim Ferriss Technique

This tutor implements Tim Ferriss's language learning system:

1. **1000 most common words** — These cover ~80% of daily Spanish conversation
2. **The "Holy Trinity"** — Focus on three verb tenses first: past (-ed), present (-ing), future (will)
3. **Sentence mining** — Every exchange is a learning opportunity
4. **Speak from day one** — Conversation, not memorization
5. **Gentle correction by echo** — Errors are corrected by repeating the correct version naturally

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────┐
│  Browser (UI)   │────▶│  FastAPI Server  │────▶│  OpenRouter  │
│  Web Speech API │     │  (port 8080)     │     │  (LLM Tutor) │
│  Speech Recog   │◀────│  /api/chat       │◀────│  GPT-4o-mini │
│  TTS (browser)  │     │  /api/tts (WS)   │     │              │
└─────────────────┘     │  /api/topics     │     └──────────────┘
                        └──────────────────┘
                                │
                        ┌───────▼────────┐
                        │  VibeVoice TTS  │
                        │  (optional)     │
                        └────────────────┘
```

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (no framework needed)
- **Backend**: Python FastAPI
- **LLM**: OpenRouter (GPT-4o-mini default, Claude/Gemini/DeepSeek options)
- **Voice**: Web Speech API (browser) or VibeVoice (optional GPU)
- **No database**: All state is in-memory

## 📁 Project Structure

```
spanish-copilot/
├── run.sh              # Start script
├── backend/
│   ├── server.py       # FastAPI server
│   └── tutor.py        # Tim Ferriss tutor logic + word list
├── frontend/
│   └── index.html      # Single-page app
└── .env                # API keys (created by run.sh)
```

## 🔧 Configuration

Set these environment variables (or they'll be prompted):

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENROUTER_API_KEY` | — | **Required**. Your OpenRouter API key |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` | LLM model for the tutor |
| `PEXELS_API_KEY` | — | Optional. Free key from https://www.pexels.com/api/ for stock photos; emoji are used without it |
| `VIBEVOICE_URL` | — | Optional VibeVoice TTS server URL |
| `PORT` | `8080` | Server port |

## 📝 Notes

- This is a **single-user** app. Sessions are in-memory.
- The 1000 most common Spanish words are embedded in `tutor.py`
- Speech recognition requires a browser that supports Web Speech API (Chrome, Edge, Safari)
- For best results, use Chrome or Edge on desktop
- No data is stored — everything resets when you refresh or reset

---

*Built with ❤️ for Antonio. ¡Buena suerte aprendiendo español!*
# Copiloto

Learn a language by having the conversations you'll actually have. Pick a real situation (ordering dinner, a pharmacy, a lost passport), pick the country, and talk out loud with an AI playing the local person. Hints appear when you're stuck; afterwards a coach tells you what to say better.

- **241 scenarios** in 12 categories, plus "describe your own situation"
- **20 languages, 55 countries**: the character speaks the way people do there
- **Voice first**: speak, hear the reply, tap for meaning; typing is the fallback
- **Mission, stars, XP, ranks, streak, scene of the day**
- **Phrasebook with spaced review** and a say-it-out-loud check
- **Accounts without passwords**, progress sync, daily reminder

## How it's built

```
app/        React Native (Expo, TypeScript): the iOS / Android app
  src/app/      screens (file-based routes): home, onboarding, scene, phrases, settings
  src/scene/    one practice session: useScene (state) + Briefing, Conversation, Results
  src/lib/      api client, auth, saved state, voice, reminders, game rules (progress.ts)
  src/ui/       theme and building blocks
backend/    Python (FastAPI): a small stateless API
  server.py     routes and request validation
  prompts.py    the role-play, hint and coaching prompts
  packs/        the scenario library (language-neutral, one file per category)
  languages.py  languages, countries, levels
  llm.py        conversation model client      speech.py   speech-recognition client
  security.py   token verification, rate limits, account deletion
  config.py     settings from the environment
supabase/   schema.sql: the one table (progress), locked down per user
tests/      API, security and catalog tests
```

How a turn works: the app records you → `POST /v1/transcribe` (Whisper) → `POST /v1/scenes/turn` (the model answers in character and returns the reply, its translation, a correction if needed, which goals are done, and three hints) → the phone speaks the reply with its built-in voice. The server stores no conversations.

Scenario text is written once in English. When a scene starts, the model localizes the character's name, opening line and cheat-sheet phrases for the chosen language and country; that result is cached, so each combination is generated once.

## Run it locally

```bash
cp .env.example .env        # add OPENROUTER_API_KEY and STT_API_KEY
./run.sh                    # API on http://localhost:8080

cd app
cp .env.example .env        # point EXPO_PUBLIC_API_URL at the API
npm install
npm start                   # press i for the iOS simulator, or w for the browser
```

Without Supabase settings the API runs with authentication off and the app without accounts. That mode is for development only: `APP_ENV=production` refuses to start without authentication.

Tests:

```bash
pip install -r requirements.txt -r requirements-dev.txt && pytest
cd app && npm test && npm run typecheck
```

## Going to production

1. **Supabase**: create a project, run `supabase/schema.sql`, enable *Anonymous sign-ins* and *Email* (OTP) under Authentication, and turn on CAPTCHA for anonymous sign-ins. Put the 6-digit `{{ .Token }}` in the email template.
2. **API**: deploy the `Dockerfile` (one instance) with `APP_ENV=production`, `OPENROUTER_API_KEY`, `STT_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Set a spending cap with each provider.
3. **App**: set `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`; set the real bundle identifier in `app/app.json`; then `npx eas-cli build --platform ios --profile production` and `npx eas-cli submit --platform ios`.
4. **App Store**: host `PRIVACY.md` at a public URL; declare microphone audio, email and usage data in the privacy questionnaire.

## Known limits

- Rate limits, the daily quota and the scene cache are in memory: correct for one server process. Move them to Postgres or Redis before running several.
- The say-it check compares what speech recognition understood with the target phrase. It tells you whether you were understood, not how native you sound.
- Voices are the phone's built-in ones. Quality varies by language; a server voice can be added later behind the same `say()` function.
- Scenario and language content is AI-assisted and has not been reviewed by native speakers.

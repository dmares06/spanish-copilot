# Copiloto

Learn a language by having the conversations you'll actually have. Pick a real situation (ordering dinner, a pharmacy, a lost passport), pick the country, and talk out loud with an AI playing the local person. Hints appear when you're stuck; afterwards a coach tells you what to say better.

- **301 scenarios** in 17 categories, from first words to living abroad, plus "describe your own situation"
- **20 languages, 55 countries**: the character speaks the way people do there
- **Voice first**: speak, hear the reply, tap for meaning; typing is the fallback
- **Mission, stars, XP, ranks, streak, scene of the day**
- **The 1,000 words**: a bank of the most useful words and expressions; look them up, quiz yourself, or pick up to five and have a conversation built around them
- **Phrasebook with spaced review**, a say-it-out-loud check, and a quick quiz after each scene
- **Daily reminder**; no account needed

## How it's built

```
app/        React Native (Expo, TypeScript): the iOS / Android app
  src/app/      screens (file-based routes): home, onboarding, scene, phrases, settings
  src/scene/    one practice session: useScene (state) + Briefing, Conversation, Results
  src/lib/      api client, session, saved state, voice, reminders, game rules (progress.ts)
  src/ui/       theme and building blocks
api/        Cloudflare Worker (TypeScript, Hono): a small stateless API, free tier
  src/index.ts    routes and request validation
  src/prompts.ts  the role-play, hint and coaching prompts
  src/packs/      the scenario library (language-neutral, one JSON file per category)
  src/catalog.ts  scenarios, languages, countries, levels, the word bank (vocabulary.json)
  src/llm.ts      conversation model client      src/speech.ts  speech-recognition client
  src/voices.ts   natural voices (text to speech)
  src/access.ts   anonymous sessions, rate limits, daily allowances
  migrations/     the database (D1): usage counters and content generated once (scene openings, translated words)
```

How a turn works: the app records you → `POST /v1/transcribe` (Whisper) → `POST /v1/scenes/turn` (the model answers in character and returns the reply, its translation, a correction if needed, which goals are done, and three hints) → `POST /v1/speech` reads the reply with a natural voice (ElevenLabs). If that fails, or the month's allowance is used up, the phone's built-in voice says it instead, so a conversation never goes silent. No conversation or recording is stored.

Scenario text is written once in English. When a scene starts, the model localizes the character's name, opening line and cheat-sheet phrases for the chosen language and country; that result is cached, so each combination is generated once. The word bank works the same way: 1,000 entries in English, in 40 groups, each group translated once per language and country.

**Identity and limits.** Each install gets an anonymous session token (no email, no password). It exists so limits apply per person: 30 requests a minute, 300 model calls a day per user, and a ceiling for everyone together (`GLOBAL_TURNS_PER_DAY`), which is the hard cap on what a day can cost. Natural voice has its own allowance: `VOICE_REPLIES_PER_MONTH` per user (600, about 60 conversations) and `GLOBAL_VOICE_REPLIES_PER_DAY` for everyone together. Both are settings in `api/wrangler.jsonc`. Progress and saved phrases live on the device.

## Run it locally

```bash
cd api
npm install
cp .dev.vars.example .dev.vars            # add OPENROUTER_API_KEY, STT_API_KEY and TTS_API_KEY
npx wrangler d1 migrations apply copiloto --local
npm run dev                               # API on http://localhost:8787

cd ../app
npm install
cp .env.example .env
npm start                                 # press i for the iOS simulator, or w for the browser
```

Tests: `cd api && npm test && npm run typecheck`, and `cd app && npm test && npm run typecheck`.

## Deploy the API (Cloudflare, free plan)

```bash
cd api
npx wrangler login
npx wrangler deploy                                   # creates the database on first run; prints the URL
npx wrangler d1 migrations apply copiloto --remote
npx wrangler secret put SESSION_SECRET                # any random string of 32+ characters
npx wrangler secret put OPENROUTER_API_KEY            # https://openrouter.ai/keys
npx wrangler secret put STT_API_KEY                   # https://console.groq.com/keys
npx wrangler secret put TTS_API_KEY                   # ElevenLabs key with text-to-speech access only (optional: without it the phone's voice is used)
```

Set a spending limit with OpenRouter and Groq as well.

## Put the app on your phone (TestFlight)

1. In `app/app.json`, replace `com.example.copiloto` with your bundle identifier.
2. In `app/eas.json`, replace the `EXPO_PUBLIC_API_URL` placeholder with the URL `wrangler deploy` printed.
3. Build and upload:
   ```bash
   cd app
   npx eas-cli login
   npx eas-cli build --platform ios --profile production --auto-submit
   ```
4. Install it from the TestFlight app. The same build is what you later submit for review.

## Known limits

- Progress lives on one device. Sign in with Apple and sync across devices are not built yet.
- The say-it check compares what speech recognition understood with the target phrase. It tells you whether you were understood, not how native you sound.
- The six natural voices are ElevenLabs' stock English-speaking voices using a multilingual model. They speak every supported language, but not with a regional accent; Thai has no natural voice and uses the phone's. Word-bank and phrase playback use the phone's voice so they don't spend the allowance.
- Everyone gets the same voice allowance for now: there is no paywall, free tier or top-up yet.
- Scenario and language content is AI-assisted and has not been reviewed by native speakers.
- The word bank is one core list of high-frequency meanings translated into each language, not a separate corpus-derived frequency ranking per language.
- Before a public launch, add App Attest so sessions can only be created by the real app.

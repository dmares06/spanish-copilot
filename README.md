# Copiloto

Learn a language by having the conversations you'll actually have. Pick a real situation (ordering dinner, a pharmacy, a lost passport), pick the country, and talk out loud with an AI playing the local person. Hints appear when you're stuck; afterwards a coach tells you what to say better.

- **301 scenarios** in 17 categories, from first words to living abroad, plus "describe your own situation"
- **20 languages, 55 countries**: the character speaks the way people do there
- **Voice first**: speak, hear the reply, tap for meaning; typing is the fallback
- **Mission, stars, XP, ranks, streak, scene of the day**
- **A path to climb**: harder situations in a category open after two easier ones there earn 2 stars (or with your level, or the Traveler and Regular ranks). Each scene has three marks of mastery: stars, 🎯 Solo (every goal, no hints) and 🌀 Twist (from the Explorer rank, the character brings in a complication). The progress screen shows hints per conversation falling over time and the situations you handle on your own
- **The 1,000 words**: a bank of the most useful words and expressions; look them up, quiz yourself, or pick up to five and have a conversation built around them
- **Phrasebook with spaced review**, a say-it-out-loud check, and a quick quiz after each scene
- **Daily reminder**; no account needed
- **Usage analytics** with PostHog (events only, never what is said; can be switched off in Settings). The event list is in `app/src/lib/analytics.ts`
- **Free plan and paid plans**: three conversations on the first day, then one a day free; subscriptions, a 30-day trip pass and voice top-ups through the App Store

**Launching?** Follow [LAUNCH.md](LAUNCH.md).

## How it's built

```
app/        React Native (Expo, TypeScript): the iOS / Android app
  src/app/      screens (file-based routes): home, onboarding, scene, phrases, settings
  src/scene/    one practice session: useScene (state) + Briefing, Conversation, Results
  src/app/upgrade.tsx   plans and prices
  src/lib/      api client, session, saved state, plan (account, purchases), voice, reminders, game rules (progress.ts)
  src/ui/       theme and building blocks
api/        Cloudflare Worker (TypeScript, Hono): a small stateless API, free tier
  src/index.ts    routes and request validation
  src/prompts.ts  the role-play, hint and coaching prompts
  src/packs/      the scenario library (language-neutral, one JSON file per category)
  src/catalog.ts  scenarios, languages, countries, levels, the word bank (vocabulary.json)
  src/llm.ts      conversation model client      src/speech.ts  speech-recognition client
  src/voices.ts   natural voices (text to speech)
  src/pictures.ts photos for new words in a reply
  src/access.ts   anonymous sessions, rate limits, allowances for the free and paid plans
  src/billing.ts  what a user has paid for (asks RevenueCat, remembers the answer)
  src/pages.ts    the public privacy, terms and support pages (text in legal/)
  migrations/     the database (D1): usage counters, plans, and content generated once (scene openings, translated words)
```

How a turn works: the app records you → `POST /v1/transcribe` (Whisper) → `POST /v1/scenes/turn` (the model answers in character and returns the reply, its translation, a correction if needed, which goals are done, three hints, and up to two things in the reply worth a picture, each with a stock photo from Pexels or an emoji) → `POST /v1/speech` reads the reply with a natural voice (ElevenLabs). If that fails, or the month's allowance is used up, the phone's built-in voice says it instead, so a conversation never goes silent. By default the conversation is hands-free: the microphone opens when the character stops talking and your turn is sent when you pause (Settings switches to tap to talk). Immersion, also in Settings, keeps English out of the conversation: instead of a translation the character can say it again more simply, and corrections come in the language you are learning. No conversation or recording is stored.

Scenario text is written once in English. When a scene starts, the model localizes the character's name, opening line and cheat-sheet phrases for the chosen language and country; that result is cached, so each combination is generated once. The word bank works the same way: 1,000 entries in English, in 40 groups, each group translated once per language and country.

**Identity and limits.** Each install gets an anonymous session token (no email, no password), kept in the Keychain so it survives a reinstall and renewed without changing who it belongs to. Limits and purchases attach to it. All limits are settings in `api/wrangler.jsonc`:

| | Free | Paid |
|---|---|---|
| Conversations started per day | 1 (3 on the first day) | no fixed number |
| Model calls | 50 a day (100 on the first day) | 2,500 a month (a conversation uses about 25) |
| Natural-voice replies per month | 30 (+20 in the first month) | 400, then top-ups, then the phone's voice |

Phrases, words and quiz answers are "saved lines": the server keeps their audio the first time anyone hears one, and replays it for everyone after that without using an allowance. A conversation's replies are not kept.

On top of these are ceilings for everyone together, which cap what a day can cost. Free users draw from their own pool, so they can never use up what paying users need.

**Payments.** Purchases are made in the app through the App Store with RevenueCat. The app never decides what is unlocked: after a purchase it asks the server, the server asks RevenueCat what that anonymous user owns, and remembers the answer in the database (re-checked daily and when a plan lapses, which also catches refunds). A subscription or a trip pass bought in the last 30 days gives the paid plan; each top-up adds 300 voice replies that do not expire and is counted once. While `PAYMENTS` is `"off"` in `wrangler.jsonc` there is no paywall and everyone gets the paid plan, which is meant for private testing only. With it `"on"`, a missing store key stops the service instead of opening it.

**Privacy and terms.** The texts are in `api/legal/` and are served at `/privacy`, `/terms` and `/support` with your details filled in from `wrangler.jsonc`. The app asks for consent to its use of AI services before the first conversation, and "Delete my data" erases the device and the server's records for that install.

## Run it locally

```bash
cd api
npm install
cp .dev.vars.example .dev.vars            # add STT_API_KEY and TTS_API_KEY (PICTURES_API_KEY is optional)
npx wrangler d1 migrations apply copiloto --local
npm run dev                               # API on http://localhost:8787

cd ../app
npm install
cp .env.example .env
npm start                                 # press i for the iOS simulator, or w for the browser
```

Tests: `cd api && npm test && npm run typecheck`, and `cd app && npm test && npm run typecheck && npm run lint`. The same checks run on every pull request (`.github/workflows/ci.yml`).

## Deploy

[LAUNCH.md](LAUNCH.md) has every step. In short: the API deploys from GitHub (Actions → Deploy API) or with `npx wrangler deploy` in `api/`; the app builds with `npx eas-cli build --platform ios --profile production --auto-submit` in `app/`.

## Known limits

- Progress lives on one device. Sign in with Apple and sync across devices are not built yet.
- The say-it check compares what speech recognition understood with the target phrase. It tells you whether you were understood, not how native you sound.
- The six natural voices are ElevenLabs' stock English-speaking voices using a multilingual model. They speak every supported language, but not with a regional accent; Thai has no natural voice and uses the phone's. Word-bank and phrase playback use the phone's voice so they don't spend the allowance.
- Trip passes and top-ups belong to the install they were bought on. They survive a reinstall on the same phone, but do not move to a new phone. Subscriptions do, through "Restore purchases".
- Hands-free listening decides you have finished from how loud the microphone is, measured against the room. It has been tested in a browser with recorded audio, not yet on phones in noisy places; tap to talk is the fallback.
- Immersion covers the conversation itself. The briefing, mission goals, results and the app's own buttons stay in English.
- Purchases have been tested against a stand-in for the store, not against the App Store itself.
- Scenario and language content is AI-assisted and has not been reviewed by native speakers.
- The word bank is one core list of high-frequency meanings translated into each language, not a separate corpus-derived frequency ranking per language.
- Sessions can be created by anything that can reach the API, not only the real app. What that can cost is capped by the free pool; App Attest would close it fully and is worth adding once there are real users.

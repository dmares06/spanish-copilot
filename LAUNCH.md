# Launch checklist

Everything in the code is done and tested as far as it can be without your accounts. What is left needs your logins, your decisions, or a real iPhone. Work top to bottom.

Steps marked 📱 can be done from a phone browser. Steps marked 💻 need a Mac or PC.

## 1. Decide (5 minutes)

- [ ] App name and bundle identifier (for example `com.yourcompany.appname`)
- [ ] Who operates the app (your name or company), a support email address, and the governing law for the terms (for example "the State of Texas, USA")
- [ ] Final prices. The app shows whatever you set in App Store Connect; chosen: monthly $7.99, annual $59.99, trip pass $9.99, voice top-up $2.99

## 2. Accounts 📱

- [ ] Apple Developer Program ($99 a year). Then in App Store Connect: sign the Paid Apps agreement and add tax and banking details. Purchases do not work until this is done.
- [ ] Apply for Apple's Small Business Program (15% commission instead of 30%)
- [ ] Cloudflare (free), Groq, ElevenLabs, Pexels (free), RevenueCat (free to start), Expo (free), PostHog (free up to 1 million events a month)
- [ ] ElevenLabs: move to a paid plan before launch. Check their terms: the free plan is, as far as I know, not licensed for commercial use.
- [ ] Set a monthly spending limit at Groq and ElevenLabs
- [ ] Pexels: the free key allows 200 photo searches an hour. Each search term is looked up once and then reused, so that goes a long way; before a big launch, ask Pexels to lift the limit (free, they ask to see the photo credit in the app).

## 3. Put the server online 📱

1. [ ] Merge the pull request on GitHub.
2. [ ] In `api/wrangler.jsonc` (edit on GitHub), fill in `APP_NAME`, `LEGAL_ENTITY`, `SUPPORT_EMAIL`, `GOVERNING_LAW`.
3. [ ] In Cloudflare: create an API token with the "Edit Cloudflare Workers" template plus D1 edit permission, and note your account id.
4. [ ] In the GitHub repository: Settings → Secrets and variables → Actions, add:
   - `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
   - `SESSION_SECRET`: any random text of 32 or more characters
   - `STT_API_KEY` (Groq transcription and conversation), `TTS_API_KEY` (ElevenLabs, text-to-speech permission only)
   - `PICTURES_API_KEY` (Pexels). Optional: without it, new words show an emoji instead of a photo.
   - `REVENUECAT_API_KEY`: add this one after step 5
5. [ ] Actions → Deploy API → Run workflow. It prints the server's address (`https://copiloto-api.<you>.workers.dev`).
6. [ ] Open `<address>/health`. It should say `"status":"ok"`, `"natural_voices":true` and `"pictures":true`. Open `<address>/privacy`, `/terms` and `/support` and read them.

**Important:** `PAYMENTS` in `api/wrangler.jsonc` starts as `"off"`: `/health` says `"payments":false` and every user gets the full plan for free. That is right for your own testing and wrong for launch. Step 5 switches it on.

## 4. Products in App Store Connect 📱

Create the app record, then under Monetization:

- [ ] A subscription group with two auto-renewable subscriptions: monthly and annual
- [ ] A consumable in-app purchase with product id `trip_pass_30d`
- [ ] A consumable in-app purchase with product id `voice_topup_300`

## 5. RevenueCat 📱

**Test first with the Test Store (no App Store setup needed).** Only the `development` build uses the Test Store key (`test_…`): RevenueCat allows it in debug builds only, and a release build (`preview`, TestFlight, App Store) that has it shows a "wrong API key" alert and stops. Purchases there are simulated and never charge anyone. `preview` and `production` use the App Store key (`appl_…`), set in `app/eas.json`: real App Store products, bought with a sandbox Apple account in TestFlight.

- [ ] In RevenueCat → **Product catalog → Products**, add to the **Test Store**: a monthly subscription, an annual subscription, a consumable `trip_pass_30d` and a consumable `voice_topup_300`, with prices
- [ ] **Entitlements**: create `pro` and attach **only** the monthly and annual subscriptions
- [ ] **Offerings**: one offering, set as **current**, with packages `$rc_monthly`, `$rc_annual`, `trip_pass` and `voice_topup` (the app looks them up by these names)
- [ ] **Paywalls**: open the current offering and create a paywall from a template. Show the monthly, annual and trip pass packages; leave the voice top-up out (paid users buy it on their own plan screen). Add links to the Terms and Privacy pages. Free users see this paywall on the phone; the web shows the app's own plans screen.
- [ ] **Customer Center** (Tools → Customer Center): turn it on and add your support email. Paid users open it from Settings → Manage subscription to cancel, change plan, restore or ask for a refund.
- [ ] Build `development` (`npx eas-cli build --platform ios --profile development`), install it, run `npx expo start` in `app`, buy each package with the Test Store, and check that the plan turns on and Settings → Manage subscription opens the Customer Center

Then for the App Store:

- [ ] Create a project and add the App Store app (it asks for an in-app purchase key from App Store Connect)
- [ ] Import the four products
- [ ] Create an entitlement named `pro` and attach **only** the monthly and annual subscriptions
- [ ] Create an offering, make it current, with four packages: Monthly (`$rc_monthly`), Annual (`$rc_annual`), and two custom packages with identifiers `trip_pass` and `voice_topup`
- [ ] Copy the **secret** API key into the GitHub secret `REVENUECAT_API_KEY`, change `"PAYMENTS": "off"` to `"on"` in `api/wrangler.jsonc`, and run Deploy API again. `/health` should now say `"payments":true`.
- [ ] Copy the **public** iOS key (starts with `appl_`) for step 6

## 6. Build the app 💻

1. [ ] `app/app.json`: set `name`, `slug`, `scheme` and both `com.example.copiloto` identifiers
2. [ ] `app/eas.json`: set `EXPO_PUBLIC_API_URL` to the server address, `EXPO_PUBLIC_REVENUECAT_IOS_KEY` to the public key, and `EXPO_PUBLIC_POSTHOG_KEY` to your PostHog project key (both profiles; add `EXPO_PUBLIC_POSTHOG_HOST` = `https://eu.i.posthog.com` if your project is in the EU)
3. [ ] Replace `app/assets/icon.png` if you want a different icon (1024×1024, no transparency)
4. [ ] Build and upload:
   ```bash
   cd app && npm install
   npx eas-cli login
   npx eas-cli build --platform ios --profile production --auto-submit
   ```
   The first build asks you to sign in to Apple and sets up certificates for you.

If the build fails in the purchases library: it installs through Swift Package Manager, which Expo marks as a preview. The fallback is `npm install react-native-purchases@11` and building again.

## 7. Test on your iPhone (TestFlight)

These are the things that could not be tested without a real device and real accounts:

- [ ] Speak in a conversation: you are understood, and the reply is read in a natural voice
- [ ] Try each voice in Settings. If they sound foreign in your language, tell me and I will swap in native voices.
- [ ] Silent switch on: you still hear replies
- [ ] Free plan: on the first day, three conversations; the fourth shows the plans screen. The next day, one.
- [ ] PostHog → Activity: events such as `scene_started` and `scene_finished` arrive from your phone. Turning off usage stats in Settings stops them.
- [ ] Buy each product with a sandbox Apple account: monthly, annual, trip pass, top-up. The plan changes within a few seconds.
- [ ] Delete and reinstall the app: the plan is still there, or comes back with "Restore purchases"
- [ ] Daily reminder arrives
- [ ] "Delete my data" in Settings returns you to the first screen
- [ ] Airplane mode: the app shows a clear message and recovers

## 8. App Store listing 📱

- [ ] Privacy Policy URL: `<address>/privacy`. Support URL: `<address>/support`. Put the Terms URL (`<address>/terms`) in the description or the license agreement field.
- [ ] App Privacy answers. Collected, not linked to identity, not used for tracking: Audio Data, Other User Content (conversation text), Purchases, User ID (a random install id), Product Interaction (usage counts). All for App Functionality. With PostHog on, also: Product Interaction and Other Diagnostic/Device data for **Analytics**, not linked to identity, not used for tracking.
- [ ] Age rating: answer the questionnaire honestly. There are dating and bar scenes and AI-generated text; expect 13+.
- [ ] Review notes: "No sign-in is needed. Conversations are generated by AI; the app asks for consent before the first one. The paywall appears from Settings → Plan, or on the free plan when starting a fourth conversation on the first day, or a second on later days."
- [ ] Screenshots, description, keywords. Add a screenshot of the plans screen to each in-app purchase for review.
- [ ] Submit the in-app purchases together with the first version

## 9. Before real users arrive

- [ ] Have a lawyer read `api/legal/terms.md` and `api/legal/privacy.md`. They are complete and written for this app, but I am not a lawyer.
- [ ] Have a native speaker spot-check a few scenes in your main languages
- [ ] As paying users grow, raise `GLOBAL_TURNS_PER_DAY` and `GLOBAL_VOICE_REPLIES_PER_DAY` in `api/wrangler.jsonc`. They cap what a day can cost; when they are reached, the app pauses for everyone.

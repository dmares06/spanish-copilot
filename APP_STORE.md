# App Store Connect fill-in sheet

Everything to type into App Store Connect, ready to paste. Work top to bottom. Items marked **you** can't be done from this sheet.

Lengths are checked against Apple's limits. The age-rating and privacy forms change wording from time to time: match the meaning if a label differs.

## 0. Only you

- [ ] **Agreements, Tax, and Banking**: sign the Paid Apps agreement, add a bank account, fill in the tax forms. Purchases don't work until Apple shows the agreement as Active (often a day or two).
- [ ] Two-factor login codes
- [ ] Screenshots (section 7)

## 1. App record

**Apps → + → New App**

| Field | Value |
|---|---|
| Platform | iOS |
| Name | `LocalSpeak` |
| Primary language | English (U.S.) |
| Bundle ID | `app.localspeak` |
| SKU | `localspeak-ios` |
| User access | Full Access |

If the name is taken, try `LocalSpeak: Trip Conversations`.

## 2. Subscriptions

**Monetization → Subscriptions → Create a subscription group**

Group reference name: `LocalSpeak Full Plan`
Group display name (localization, English U.S.): `Full Plan`

Both subscriptions go in this one group, so people can switch between them without paying twice.

| | Monthly | Annual |
|---|---|---|
| Reference name | `Monthly` | `Annual` |
| Product ID | `monthly` | `annual` |
| Duration | 1 month | 1 year |
| Level in group | 1 | 1 |
| Price (USA) | `$7.99` | `$59.99` |
| Display name | `LocalSpeak Monthly` | `LocalSpeak Annual` |
| Description | `Full plan: more scenes, 400 voice replies` | `The full plan for a year, billed yearly` |

Put both at the **same level**: they unlock the same thing, so a switch is a "crossgrade".
Availability: the same countries as the app (section 4b): **not** the EU and **not** China mainland. Let Apple set the other countries' prices from the U.S. price.
Review screenshot: a screenshot of the app's plans screen (the same one for both).
Review notes: `Unlocks more practice conversations per day and 400 natural-voice replies per month. Reach it from the Me tab → Your plan.`

## 3. In-app purchases

**Monetization → In-App Purchases → +**. Both are **Consumable**. These two Product IDs must match exactly: the server looks for them.

| | Trip pass | Voice top-up |
|---|---|---|
| Type | Consumable | Consumable |
| Reference name | `Trip pass 30 days` | `Voice top-up 300` |
| Product ID | `trip_pass_30d` | `voice_topup_300` |
| Price (USA) | `$9.99` | `$2.99` |
| Display name | `Trip Pass (30 days)` | `300 Voice Replies` |
| Description | `Full plan for 30 days. No renewal.` | `300 more natural-voice replies` |

Review screenshot: the plans screen.
Review notes (trip pass): `One-time purchase. Gives the full plan for 30 days from purchase, then ends. It can be bought again for another trip, which is why it is a consumable.`
Review notes (top-up): `Adds 300 natural-voice replies. Offered only to users on the full plan, on the plans screen (Me tab → Your plan).`

## 4. App information

| Field | Value |
|---|---|
| Subtitle | `Rehearse your trip out loud` |
| Primary category | Travel |
| Secondary category | Education |
| Content rights | Yes, it contains third-party content (photos from Pexels), and you have the rights to use it (Pexels licence). This needs `PICTURES_API_KEY` on the server: `/health` must say `"pictures":true`. Without it the app shows emoji and no photos, so answer No |
| Privacy Policy URL | `https://localspeak.app/privacy` |
| License agreement | Apple's standard EULA is fine. The Terms link is in the description. |

## 4b. Countries

**Pricing and Availability → App Availability → Specific Countries or Regions**

Select all, then untick **China mainland** and the 27 EU countries: Austria, Belgium, Bulgaria, Croatia, Cyprus, Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden.

If there is an option to add new countries automatically, leave it off. Use the same list for both subscriptions and both in-app purchases.

## 5. Version page (1.0)

**Promotional text**

```
Flying soon? Rehearse the hotel check-in, the dinner order and the train ticket out loud, in the local language, before you land. Your first conversations are free.
```

**Description**

```
LocalSpeak is for people with a trip coming up, not for people who want to study a language for years.

Tell it where you're going and what you'll do. It builds the conversations you'll really have: checking in, ordering dinner, buying a train ticket, asking for directions. Then it plays the other side while you practice out loud.

HOW IT WORKS
• Share your trip. Paste your itinerary or pick your activities, your destination and your travel date.
• Talk it through. Speak out loud in short, two-minute scenes. If you get stuck, ask for a hint, replay a line or slow it down.
• Land ready. After each scene a coach shows what you said well and what to say better. Your trip page tracks which conversations you can handle on your own.

MADE FOR TRAVELERS
• Scenes built from your own plans, in 20 languages
• Local phrasing for the country you're visiting, not textbook phrases
• Natural voices to listen to, and you can type instead of speaking
• A word coach for pronunciation
• Save the phrases worth keeping and review them before you go
• Practice alongside a travel buddy and keep a shared streak
• No account and no sign-up: open it and start talking

FREE TO START
Three conversations on your first day and one a day after that.

THE FULL PLAN
More conversations each day, rehearsals of your own situations, and 400 natural-voice replies a month.
• Trip pass: 30 days, pay once, no renewal
• Monthly or annual subscription

Subscriptions are charged to your Apple account and renew automatically unless cancelled at least 24 hours before the end of the period. Manage or cancel them in your Apple account settings.

Conversations are generated by AI and can contain mistakes.

Terms of Use: https://localspeak.app/terms
Privacy Policy: https://localspeak.app/privacy
```

**Keywords**

```
travel,phrasebook,trip,spanish,italian,japanese,french,german,speak,conversation,phrases,vacation
```

| Field | Value |
|---|---|
| Support URL | `https://localspeak.app/support` |
| Marketing URL | `https://localspeak.app` |
| Copyright | `2026 Dylan Mares` |
| Version | `1.0.0` |

## 6. App Review information

Sign-in required: **No** (untick it).
Contact: your name, phone and email.

**Notes**

```
No sign-in is needed: the app creates an anonymous install ID.

AI: conversations, hints and coaching are generated by AI. Speech is transcribed and replies are written by Groq; natural voices come from ElevenLabs. Before the first conversation the app shows a "Before you start" screen. It names both companies and what each receives: Groq gets voice recordings and conversation text (transcription, replies, hints, coaching), and ElevenLabs gets the text to read aloud. The Privacy Policy is linked there, and the user must tap "Agree and start".

Microphone: used only while the user is speaking in a practice conversation. Typing works as an alternative.

Purchases: the plans screen opens from the Me tab → "Your plan", from Settings, or when the free plan runs out (a fourth conversation on the first day, a second on later days). Products: monthly and annual subscriptions (one group), a 30-day trip pass (consumable, no renewal), and a voice top-up (consumable, shown only to users on the full plan). "Restore purchases" is on the plans screen.

Data deletion: Settings → "Delete my data".
```

## 7. Screenshots (you)

Apple needs 6.9-inch iPhone screenshots (1320 × 2868). Take them on your phone in the TestFlight build, three to six of:

1. A conversation in progress, with the goal chips and a reply showing
2. The trip page with scenes marked ready
3. The results screen with coaching
4. Onboarding: "What's on your itinerary?"
5. Hints open ("You could say…")
6. The plans screen (also used as the review screenshot for each product)

## 8. App Privacy

**App Privacy → Get Started → Yes, we collect data.** For every type below: **not linked to the user's identity, not used for tracking.**

| Data type | Purpose |
|---|---|
| Audio Data | App Functionality |
| Other User Content (the conversation text) | App Functionality |
| Purchases (purchase history) | App Functionality |
| User ID (a random install ID) | App Functionality |
| Product Interaction | App Functionality, Analytics |
| Other Diagnostic Data | Analytics |

Tracking: **No**.

## 9. Age rating

Answer honestly. What matters for this app:

- Alcohol, tobacco or drug use or references: **Infrequent/Mild** (bar and restaurant scenes)
- Mature or suggestive themes: **Infrequent/Mild** (a dating scene)
- Everything else (violence, profanity, horror, gambling, medical, contests): **None**
- Unrestricted web access: **No**
- User-generated content shared between users: **No**
- If asked about AI or chatbot features: **Yes**, it generates conversation text

Expect a 13+ rating (12+ on the older scale).

## 10. Export compliance

The build already declares that it uses no non-exempt encryption (standard HTTPS only), so Apple shouldn't ask. If it does: **No** proprietary or non-standard encryption.

## 11. After the products exist

1. RevenueCat → **Apps & providers → + Add → App Store**: bundle ID `app.localspeak`, and upload an **In-App Purchase key** (App Store Connect → Users and Access → Integrations → In-App Purchase → generate, download the `.p8`).
2. RevenueCat → **Products → Import** the four products.
3. Attach `monthly` and `annual` to the `pro` entitlement. Attach all four to the `default` offering's packages (`$rc_monthly`, `$rc_annual`, `trip_pass`, `voice_topup`), next to the Test Store products already there.
4. Copy the public **App Store API key** (starts with `appl_`) so it can go into the preview and production builds.
5. Submit the four products for review **together with** version 1.0 (on the version page, "In-App Purchases and Subscriptions" → select all four).

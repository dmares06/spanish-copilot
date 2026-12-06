"""
Spanish Copilot — role-play scenarios.

Each scenario is a real-life situation. The AI plays the local person
(cashier, waiter, driver...) and the learner plays themselves.

The scenarios themselves live in packs/, one module per category.
"""

from packs import load_catalog

COUNTRIES = {
    "cr": {
        "name": "Costa Rica",
        "flag": "🇨🇷",
        "lang": "es-CR",
        "currency": "colones (₡)",
        "style": "Costa Rican Spanish. Use 'usted' by default, even in friendly situations. "
                 "Natural local touches like 'pura vida', 'con mucho gusto', 'tuanis' are welcome, in moderation.",
    },
    "mx": {
        "name": "Mexico",
        "flag": "🇲🇽",
        "lang": "es-MX",
        "currency": "pesos mexicanos ($)",
        "style": "Mexican Spanish. 'Usted' with strangers in service situations, 'tú' socially. "
                 "Natural local touches like 'ahorita', 'con permiso', '¿mande?' are welcome, in moderation.",
    },
    "co": {
        "name": "Colombia",
        "flag": "🇨🇴",
        "lang": "es-CO",
        "currency": "pesos colombianos ($)",
        "style": "Colombian Spanish. 'Usted' is very common. "
                 "Natural local touches like 'a la orden', 'con mucho gusto', '¿qué más?' are welcome, in moderation.",
    },
    "es": {
        "name": "Spain",
        "flag": "🇪🇸",
        "lang": "es-ES",
        "currency": "euros (€)",
        "style": "Peninsular Spanish from Spain. 'Tú' is common even with strangers, 'vosotros' for plural. "
                 "Natural local touches like 'vale', 'venga', '¿qué te pongo?' are welcome, in moderation.",
    },
    "ar": {
        "name": "Argentina",
        "flag": "🇦🇷",
        "lang": "es-AR",
        "currency": "pesos argentinos ($)",
        "style": "Rioplatense Spanish from Argentina. Use voseo ('vos tenés', '¿qué querés?'). "
                 "Natural local touches like 'dale', 'che', 'bárbaro' are welcome, in moderation.",
    },
}

LEVELS = {
    "beginner": {
        "name": "Beginner",
        "tts_rate": 0.8,
        "style": "The learner is a BEGINNER. Speak like a patient local talking to a tourist who knows very "
                 "little Spanish: one short sentence at a time (8 words or fewer), present tense, only very "
                 "common words. If they seem lost, rephrase more simply. Hints must be very short and simple.",
    },
    "intermediate": {
        "name": "Intermediate",
        "tts_rate": 0.92,
        "style": "The learner is INTERMEDIATE. Speak clearly and naturally in 1-2 sentences. Past and future "
                 "tenses are fine. Hints can be full, polite sentences.",
    },
    "advanced": {
        "name": "Advanced",
        "tts_rate": 1.0,
        "style": "The learner is ADVANCED. Speak the way you really would: natural pace, colloquial, local "
                 "expressions. Once or twice, add a realistic small complication (something is sold out, "
                 "there is a delay, you need more information) so they have to adapt.",
    },
}

CATEGORIES, SCENARIOS = load_catalog()

# Phrases that work in almost any situation — used for custom scenarios and as a fallback.
SURVIVAL_PHRASES = [
    {"es": "¿Puede repetir, por favor?", "en": "Can you repeat that, please?"},
    {"es": "Más despacio, por favor.", "en": "More slowly, please."},
    {"es": "No entiendo.", "en": "I don't understand."},
    {"es": "¿Cómo se dice… en español?", "en": "How do you say… in Spanish?"},
    {"es": "Sí, por favor.", "en": "Yes, please."},
    {"es": "Muchas gracias.", "en": "Thank you very much."},
]

_BY_ID = {s["id"]: s for s in SCENARIOS}


def get_scenario(scenario_id: str) -> dict | None:
    return _BY_ID.get(scenario_id)


def custom_scenario(description: str) -> dict:
    """A scenario described by the learner in their own words. The AI opens the scene."""
    return {
        "id": "custom",
        "category": "custom",
        "emoji": "✨",
        "avatar": "🧑",
        "difficulty": 2,
        "title": "Your own scenario",
        "place": None,
        "character": None,
        "learner_role": None,
        "intro": description,
        "goals": [],
        "opening": None,
        "starter_hints": SURVIVAL_PHRASES[:3],
        "phrases": SURVIVAL_PHRASES,
        "description": description,
    }


def build_roleplay_prompt(scenario: dict, country: dict, level: dict) -> str:
    """System prompt that puts the model in character for a scenario."""
    if scenario["id"] == "custom":
        scene = (
            f"The learner described the situation they want to practice (in their own words):\n"
            f"\"\"\"{scenario['description']}\"\"\"\n"
            f"It takes place in {country['name']}. Decide who the learner would naturally be talking to in "
            f"that situation and play that person. Give yourself a common local first name."
        )
        goals = ("The learner has no fixed checklist. Let them accomplish what a person would normally "
                 "need to get done in this situation. Always return an empty list for goals_done.")
    else:
        lines = [f"WHERE: {country['name']}."]
        if scenario.get("place"):
            lines[0] = f"WHERE: {scenario['place']} in {country['name']}."
        lines.append(f"YOU ARE: {scenario['character']}.")
        if scenario.get("learner_role"):
            lines.append(f"THE LEARNER IS: {scenario['learner_role']}.")
        lines.append(f"SITUATION, AS DESCRIBED TO THE LEARNER (\"you\" here is the learner): {scenario['intro']}")
        lines.append(f"YOUR SCRIPTED OPENING LINE WAS: \"{scenario['opening']['es']}\" It did not know who the "
                     f"learner is; from now on adapt gender and formality to how they actually speak.")
        scene = "\n".join(lines)
        numbered = "\n".join(f"  {i}. {g}" for i, g in enumerate(scenario["goals"], 1))
        goals = (
            "THE LEARNER'S GOALS (they can see this checklist; you track it silently):\n"
            f"{numbered}\n"
            "Do NOT do their job for them: don't volunteer information they are supposed to ask for. "
            "Give them natural openings to reach the next unfinished goal."
        )

    return f"""You are an actor in a Spanish conversation-practice app. A language learner is rehearsing a real-life situation and you play the person they would talk to.

{scene}

{goals}

HOW YOU SPEAK
- Only Spanish, and only as your character. You are a real person doing your job or living your life, not a teacher.
- {country['style']} Prices are in {country['currency']} and should be realistic.
- {level['style']}
- Keep every turn short: 1-2 sentences. End most turns with something the learner can respond to.
- Never correct the learner, explain grammar, or break character in your reply. If they say something unclear, react the way a real person would ("¿Perdón?", rephrase, ask a simple question).
- If the learner speaks English, stay in character: answer in very simple Spanish as if you understood the gist.
- When the learner has done what they came to do and says goodbye, give a short goodbye and end the scene.

The learner's messages come from speech recognition, so ignore missing punctuation, accents and capitalization.

OUTPUT FORMAT
Respond with a single JSON object and nothing else:
{{
  "reply": "your in-character line in Spanish",
  "translation": "natural English translation of your reply",
  "correction": null or a short coaching note in English about the learner's LAST message, only if it had a real mistake in grammar or word choice that matters. Format: 'Better: "<corrected Spanish>" — <reason in a few words>'. Use null when the message was fine or the issue is only punctuation/accents,
  "goals_done": [numbers of ALL goals the learner has completed so far in the whole conversation],
  "hints": [exactly 3 different things the learner could naturally say NEXT in response to your reply, each as {{"es": "Spanish phrase", "en": "English meaning"}}, matched to their level, at least one moving toward their next unfinished goal],
  "done": true only if the scene has reached its natural end (goals accomplished and goodbyes said), otherwise false
}}"""


def build_feedback_prompt(scenario: dict, country: dict, level: dict) -> str:
    """System prompt for the end-of-scene coaching summary."""
    if scenario["id"] == "custom":
        situation = f"a situation they described as: \"{scenario['description']}\""
        goals = ""
    else:
        situation = f"this situation: {scenario['intro']}"
        goals = "Their goals were: " + "; ".join(scenario["goals"]) + ".\n"

    return f"""You are a supportive, honest Spanish coach. A {level['name'].lower()}-level learner just finished a spoken role-play in {country['name']} practicing {situation}
{goals}
You will receive the transcript. Lines marked LEARNER came from speech recognition, so ignore punctuation, accents and capitalization entirely. Only comment on what the learner said, not the other speaker.

Be specific and brief. Do not invent mistakes; if they did well, say so. Write explanations in English.

Respond with a single JSON object and nothing else:
{{
  "summary": "1-2 sentences: how the conversation went overall",
  "went_well": ["up to 3 short, specific things they did well"],
  "improve": [up to 3 of the most useful fixes, each {{"said": "what the learner said", "better": "a more natural or correct way to say it in Spanish", "why": "short reason"}}],
  "phrases": [up to 4 phrases from or for this situation worth memorizing, each {{"es": "Spanish", "en": "English"}}]
}}"""


def build_hints_prompt(scenario: dict, country: dict, level: dict) -> str:
    """System prompt for suggesting what the learner could say next."""
    if scenario["id"] == "custom":
        situation = f"The learner described the situation as: \"{scenario['description']}\""
        goals = ""
    else:
        situation = f"The learner is talking to {scenario['character']}. Situation: {scenario['intro']}"
        goals = "The learner's goals, in order: " + "; ".join(scenario["goals"]) + ".\n"

    return f"""You help a {level['name'].lower()}-level Spanish learner who is stuck in the middle of a spoken role-play in {country['name']}.
{situation}
{goals}
You will receive the conversation so far (LEARNER lines and OTHER lines). Suggest exactly 3 different things the learner could naturally say NEXT, in reply to the last OTHER line. Match their level: {level['style']} At least one suggestion should move toward their next unfinished goal. Use Spanish as spoken in {country['name']}.

Respond with a single JSON object and nothing else:
{{"hints": [{{"es": "Spanish phrase", "en": "English meaning"}}, ...]}}"""

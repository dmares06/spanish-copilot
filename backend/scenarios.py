"""
Spanish Copilot — role-play scenarios.

Each scenario is a real-life situation. The AI plays the local person
(cashier, waiter, driver...) and the learner plays themselves.

To add a scenario, append a dict to SCENARIOS with the same keys.
"""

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

CATEGORIES = [
    {"id": "food", "name": "Food & drink"},
    {"id": "errands", "name": "Shopping & errands"},
    {"id": "transport", "name": "Getting around"},
    {"id": "people", "name": "Travel & people"},
]

SCENARIOS = [
    # ── Food & drink ─────────────────────────────────────────────────────────
    {
        "id": "restaurant",
        "category": "food",
        "emoji": "🍽️",
        "title": "Ordering at a restaurant",
        "place": "a small local restaurant",
        "character": "Carlos, the waiter",
        "learner_role": "a customer who just sat down to eat",
        "intro": "You've just sat down at a small local restaurant. Carlos, the waiter, comes over to your table.",
        "goals": [
            "Order something to drink",
            "Ask what he recommends",
            "Order your food",
            "Ask for the check",
        ],
        "opening": {"es": "¡Buenas tardes! Aquí tiene el menú. ¿Qué desea tomar?",
                    "en": "Good afternoon! Here is the menu. What would you like to drink?"},
        "starter_hints": [
            {"es": "Un agua, por favor.", "en": "A water, please."},
            {"es": "Una cerveza, por favor.", "en": "A beer, please."},
            {"es": "¿Qué jugos tiene?", "en": "What juices do you have?"},
        ],
        "phrases": [
            {"es": "¿Qué me recomienda?", "en": "What do you recommend?"},
            {"es": "Quiero el pollo con arroz.", "en": "I want the chicken with rice."},
            {"es": "¿Qué lleva este plato?", "en": "What's in this dish?"},
            {"es": "Sin picante, por favor.", "en": "Not spicy, please."},
            {"es": "Está muy rico.", "en": "It's very tasty."},
            {"es": "La cuenta, por favor.", "en": "The check, please."},
        ],
    },
    {
        "id": "cafe",
        "category": "food",
        "emoji": "☕",
        "title": "Getting a coffee",
        "place": "a neighborhood coffee shop",
        "character": "Lucía, the barista",
        "learner_role": "a customer at the counter",
        "intro": "You step up to the counter of a neighborhood coffee shop. Lucía, the barista, looks up and smiles.",
        "goals": [
            "Order a coffee the way you like it",
            "Say if it's for here or to go",
            "Ask for the wifi password",
            "Pay",
        ],
        "opening": {"es": "¡Hola, buenos días! ¿Qué le sirvo?",
                    "en": "Hi, good morning! What can I get you?"},
        "starter_hints": [
            {"es": "Un café con leche, por favor.", "en": "A coffee with milk, please."},
            {"es": "Un café negro, por favor.", "en": "A black coffee, please."},
            {"es": "¿Tiene café frío?", "en": "Do you have iced coffee?"},
        ],
        "phrases": [
            {"es": "Para llevar, por favor.", "en": "To go, please."},
            {"es": "Para tomar aquí.", "en": "For here."},
            {"es": "Sin azúcar.", "en": "No sugar."},
            {"es": "¿Cuál es la clave del wifi?", "en": "What's the wifi password?"},
            {"es": "¿Cuánto es?", "en": "How much is it?"},
            {"es": "¿Puedo pagar con tarjeta?", "en": "Can I pay by card?"},
        ],
    },
    # ── Shopping & errands ───────────────────────────────────────────────────
    {
        "id": "supermarket",
        "category": "errands",
        "emoji": "🛒",
        "title": "At the grocery store",
        "place": "a neighborhood grocery store",
        "character": "Marta, a friendly employee who also works the register",
        "learner_role": "a customer who needs a few groceries",
        "intro": "You walk into a neighborhood grocery store. You need rice and some fresh fruit, "
                 "but you don't know where anything is. Marta, who works there, greets you.",
        "goals": [
            "Greet Marta",
            "Ask where to find something",
            "Ask how much something costs",
            "Pay and say goodbye",
        ],
        "opening": {"es": "¡Buenos días! ¿En qué le puedo ayudar?",
                    "en": "Good morning! How can I help you?"},
        "starter_hints": [
            {"es": "Buenos días. Busco arroz.", "en": "Good morning. I'm looking for rice."},
            {"es": "Hola, ¿dónde está la fruta?", "en": "Hi, where is the fruit?"},
            {"es": "Buenos días, ¿cómo está?", "en": "Good morning, how are you?"},
        ],
        "phrases": [
            {"es": "¿Dónde está el arroz?", "en": "Where is the rice?"},
            {"es": "¿Tiene piña?", "en": "Do you have pineapple?"},
            {"es": "¿Cuánto cuesta?", "en": "How much does it cost?"},
            {"es": "Quiero un kilo, por favor.", "en": "I want one kilo, please."},
            {"es": "¿Me da una bolsa, por favor?", "en": "Can I have a bag, please?"},
            {"es": "Gracias, muy amable.", "en": "Thank you, very kind."},
        ],
    },
    {
        "id": "pharmacy",
        "category": "errands",
        "emoji": "💊",
        "title": "At the pharmacy",
        "place": "a pharmacy",
        "character": "Elena, the pharmacist",
        "learner_role": "a traveler who doesn't feel well",
        "intro": "You woke up with a headache and a sore throat. You walk into a pharmacy and Elena, "
                 "the pharmacist, is behind the counter.",
        "goals": [
            "Explain how you feel",
            "Ask what she recommends",
            "Ask how often to take it",
            "Pay",
        ],
        "opening": {"es": "Buenas tardes. ¿Cómo le puedo ayudar?",
                    "en": "Good afternoon. How can I help you?"},
        "starter_hints": [
            {"es": "Me duele la cabeza.", "en": "My head hurts."},
            {"es": "Me duele la garganta.", "en": "My throat hurts."},
            {"es": "No me siento bien.", "en": "I don't feel well."},
        ],
        "phrases": [
            {"es": "Tengo fiebre.", "en": "I have a fever."},
            {"es": "Desde ayer.", "en": "Since yesterday."},
            {"es": "¿Qué me recomienda?", "en": "What do you recommend?"},
            {"es": "¿Cada cuánto la tomo?", "en": "How often do I take it?"},
            {"es": "Soy alérgico a la penicilina.", "en": "I'm allergic to penicillin."},
            {"es": "¿Necesito receta?", "en": "Do I need a prescription?"},
        ],
    },
    {
        "id": "market",
        "category": "errands",
        "emoji": "🧺",
        "title": "Bargaining at a market",
        "place": "a souvenir stall in a street market",
        "character": "Rosa, a souvenir vendor who enjoys a bit of friendly bargaining",
        "learner_role": "a visitor looking for a gift to bring home",
        "intro": "You're walking through a street market looking for a gift to bring home. "
                 "Rosa waves you over to her stall.",
        "goals": [
            "Say what you're looking for",
            "Ask the price",
            "Negotiate a better price",
            "Buy it or politely say no",
        ],
        "opening": {"es": "¡Pase adelante! Tengo cosas muy bonitas. ¿Qué busca?",
                    "en": "Come on in! I have very nice things. What are you looking for?"},
        "starter_hints": [
            {"es": "Busco un regalo.", "en": "I'm looking for a gift."},
            {"es": "Solo estoy mirando, gracias.", "en": "I'm just looking, thanks."},
            {"es": "Busco algo para mi mamá.", "en": "I'm looking for something for my mom."},
        ],
        "phrases": [
            {"es": "¿Cuánto cuesta esto?", "en": "How much is this?"},
            {"es": "Es muy caro.", "en": "It's very expensive."},
            {"es": "¿Me hace un descuento?", "en": "Can you give me a discount?"},
            {"es": "¿Y si llevo dos?", "en": "What if I take two?"},
            {"es": "Me lo llevo.", "en": "I'll take it."},
            {"es": "Gracias, lo voy a pensar.", "en": "Thanks, I'll think about it."},
        ],
    },
    # ── Getting around ───────────────────────────────────────────────────────
    {
        "id": "taxi",
        "category": "transport",
        "emoji": "🚕",
        "title": "Taking a taxi",
        "place": "a taxi outside the airport",
        "character": "Luis, a talkative taxi driver",
        "learner_role": "a passenger who just landed and needs to get to their hotel",
        "intro": "You just landed and got into a taxi outside the airport. You need to get to your hotel "
                 "downtown. Luis, the driver, turns around.",
        "goals": [
            "Tell him where you're going",
            "Ask how much it will cost",
            "Ask how long it takes",
            "Pay and thank him",
        ],
        "opening": {"es": "¡Buenas! ¿Adónde vamos?",
                    "en": "Hello! Where are we going?"},
        "starter_hints": [
            {"es": "Al centro, por favor.", "en": "Downtown, please."},
            {"es": "Voy al Hotel Central.", "en": "I'm going to the Hotel Central."},
            {"es": "A esta dirección, por favor.", "en": "To this address, please."},
        ],
        "phrases": [
            {"es": "¿Cuánto cuesta hasta el centro?", "en": "How much is it to downtown?"},
            {"es": "¿Cuánto tiempo tarda?", "en": "How long does it take?"},
            {"es": "¿Usa el taxímetro?", "en": "Do you use the meter?"},
            {"es": "Aquí está bien, gracias.", "en": "Here is fine, thanks."},
            {"es": "¿Acepta tarjeta?", "en": "Do you take cards?"},
            {"es": "Quédese con el cambio.", "en": "Keep the change."},
        ],
    },
    {
        "id": "directions",
        "category": "transport",
        "emoji": "🗺️",
        "title": "Asking for directions",
        "place": "a street corner downtown",
        "character": "Sofía, a local on her way to work",
        "learner_role": "a visitor who is lost and looking for the central park",
        "intro": "You're lost downtown and your phone is dead. You're trying to find the central park. "
                 "Sofía, a local, notices you looking around.",
        "goals": [
            "Say what place you're looking for",
            "Ask if it's far",
            "Repeat the directions back to confirm",
            "Thank her",
        ],
        "opening": {"es": "Hola. ¿Necesita ayuda?",
                    "en": "Hi. Do you need help?"},
        "starter_hints": [
            {"es": "Sí, por favor. Busco el parque central.", "en": "Yes, please. I'm looking for the central park."},
            {"es": "Sí. ¿Dónde está el parque central?", "en": "Yes. Where is the central park?"},
            {"es": "Sí, estoy un poco perdido.", "en": "Yes, I'm a little lost."},
        ],
        "phrases": [
            {"es": "¿Está lejos?", "en": "Is it far?"},
            {"es": "¿Puedo ir caminando?", "en": "Can I walk there?"},
            {"es": "¿A la derecha o a la izquierda?", "en": "To the right or to the left?"},
            {"es": "¿Puede repetir, por favor?", "en": "Can you repeat that, please?"},
            {"es": "Más despacio, por favor.", "en": "More slowly, please."},
            {"es": "Entonces, sigo recto y luego a la derecha.", "en": "So, I go straight and then right."},
        ],
    },
    {
        "id": "bus",
        "category": "transport",
        "emoji": "🚌",
        "title": "Buying a bus ticket",
        "place": "the ticket window of a bus station",
        "character": "Jorge, the ticket agent",
        "learner_role": "a traveler who wants to go to the beach",
        "intro": "You're at the bus station and you want to get to the beach today. "
                 "You walk up to the ticket window where Jorge is working.",
        "goals": [
            "Ask for a ticket to your destination",
            "Ask what time the bus leaves",
            "Ask the price",
            "Ask where the bus leaves from",
        ],
        "opening": {"es": "Buenas. ¿Para dónde viaja?",
                    "en": "Hello. Where are you traveling to?"},
        "starter_hints": [
            {"es": "Un boleto para la playa, por favor.", "en": "One ticket to the beach, please."},
            {"es": "Quiero ir a la playa.", "en": "I want to go to the beach."},
            {"es": "¿Hay bus para la playa hoy?", "en": "Is there a bus to the beach today?"},
        ],
        "phrases": [
            {"es": "¿A qué hora sale el próximo bus?", "en": "What time does the next bus leave?"},
            {"es": "¿Cuánto cuesta el boleto?", "en": "How much is the ticket?"},
            {"es": "¿Cuánto dura el viaje?", "en": "How long is the trip?"},
            {"es": "¿De dónde sale?", "en": "Where does it leave from?"},
            {"es": "Ida y vuelta, por favor.", "en": "Round trip, please."},
            {"es": "¿Es directo?", "en": "Is it direct?"},
        ],
    },
    # ── Travel & people ──────────────────────────────────────────────────────
    {
        "id": "hotel",
        "category": "people",
        "emoji": "🏨",
        "title": "Checking into a hotel",
        "place": "the front desk of a small hotel",
        "character": "Andrea, the receptionist",
        "learner_role": "a guest arriving with a reservation",
        "intro": "After a long trip you arrive at your hotel. You have a reservation for three nights. "
                 "Andrea is at the front desk.",
        "goals": [
            "Say you have a reservation and give your name",
            "Ask what time breakfast is",
            "Ask for something you need (wifi, towels, a quiet room...)",
            "Thank her and say good night",
        ],
        "opening": {"es": "Buenas noches. ¿Tiene una reservación?",
                    "en": "Good evening. Do you have a reservation?"},
        "starter_hints": [
            {"es": "Sí, tengo una reservación.", "en": "Yes, I have a reservation."},
            {"es": "Sí, a nombre de…", "en": "Yes, under the name…"},
            {"es": "Sí, por tres noches.", "en": "Yes, for three nights."},
        ],
        "phrases": [
            {"es": "Mi nombre es…", "en": "My name is…"},
            {"es": "¿A qué hora es el desayuno?", "en": "What time is breakfast?"},
            {"es": "¿Cuál es la clave del wifi?", "en": "What's the wifi password?"},
            {"es": "¿Me puede dar otra toalla?", "en": "Can you give me another towel?"},
            {"es": "¿A qué hora es la salida?", "en": "What time is checkout?"},
            {"es": "Muchas gracias, buenas noches.", "en": "Thank you very much, good night."},
        ],
    },
    {
        "id": "meeting",
        "category": "people",
        "emoji": "👋",
        "title": "Meeting someone new",
        "place": "the common area of a hostel",
        "character": "Diego, a friendly local about your age who loves meeting travelers",
        "learner_role": "a traveler relaxing in the common area",
        "intro": "You're relaxing in the common area of your hostel. Diego, a friendly local, "
                 "sits down next to you and starts chatting.",
        "goals": [
            "Introduce yourself and say where you're from",
            "Ask Diego something about himself",
            "Talk about what you do or what you like",
            "Say goodbye",
        ],
        "opening": {"es": "¡Hola! Me llamo Diego. ¿Y tú, cómo te llamas?",
                    "en": "Hi! My name is Diego. And you, what's your name?"},
        "starter_hints": [
            {"es": "Hola, me llamo… Mucho gusto.", "en": "Hi, my name is… Nice to meet you."},
            {"es": "Soy de Estados Unidos.", "en": "I'm from the United States."},
            {"es": "Mucho gusto, Diego.", "en": "Nice to meet you, Diego."},
        ],
        "phrases": [
            {"es": "¿De dónde eres?", "en": "Where are you from?"},
            {"es": "¿A qué te dedicas?", "en": "What do you do for work?"},
            {"es": "Estoy aprendiendo español.", "en": "I'm learning Spanish."},
            {"es": "Me gusta mucho este país.", "en": "I really like this country."},
            {"es": "¿Qué me recomiendas hacer aquí?", "en": "What do you recommend I do here?"},
            {"es": "Fue un gusto. ¡Nos vemos!", "en": "It was a pleasure. See you!"},
        ],
    },
]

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
        scene = (
            f"PLACE: {scenario['place']} in {country['name']}.\n"
            f"YOU ARE: {scenario['character']}.\n"
            f"THE LEARNER IS: {scenario['learner_role']}.\n"
            f"SITUATION, AS DESCRIBED TO THE LEARNER (\"you\" here is the learner): {scenario['intro']}"
        )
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

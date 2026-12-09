"""
Spanish Copilot Tutor — Tim Ferriss Technique + 1000 Most Common Words
"""
import re

# Tim Ferriss's language learning system:
# 1. Learn the 1000 most common words (cover ~80% of daily speech)
# 2. Master the "holy trinity" of sentence patterns
# 3. Use sentence mining + spaced repetition
# 4. Focus on immediate utility — speak from day one

# ── Stage System ──────────────────────────────────────────────────────────────────
# 5 stages of Spanish proficiency, mapped to Tim Ferriss technique progression

STAGES = [
    {
        "id": 1,
        "name": "Cimientos",
        "title": "Foundation",
        "emoji": "🌱",
        "min_conversations": 0,
        "min_words": 0,
        "min_topics": 0,
        "description": "Greetings, introductions, basic verbs (ser/estar/tener)",
        "tts_speed": 0.7,
        "max_sentence_length": 8,
        "grammar_focus": "Present tense, ser vs estar, basic questions",
        "vocabulary_band": "Top 100 words",
        "prompt_instruction": "NIVEL PRINCIPIANTE ABSOLUTO (Etapa 1: Cimientos). Usa SOLO oraciones de 5-8 palabras. Habla MUY LENTO. Usa solo presente de indicativo. Pregunta cosas básicas: nombre, origen, cómo está. Corrige con eco simple. Celebra cada intento."
    },
    {
        "id": 2,
        "name": "Construcción",
        "title": "Building",
        "emoji": "🏗️",
        "min_conversations": 5,
        "min_words": 50,
        "min_topics": 2,
        "description": "Family, food, daily routine, present tense mastery",
        "tts_speed": 0.8,
        "max_sentence_length": 10,
        "grammar_focus": "Present tense mastery, reflexive verbs, gustar",
        "vocabulary_band": "Top 300 words",
        "prompt_instruction": "NIVEL ELEMENTAL (Etapa 2: Construcción). Usa oraciones de 6-10 palabras. Habla lento pero natural. Usa presente, verbos reflexivos, y 'gustar'. Introduce pretérito perfecto simple ocasionalmente. Pregunta sobre rutina, familia, comida."
    },
    {
        "id": 3,
        "name": "Expansión",
        "title": "Expanding",
        "emoji": "🌿",
        "min_conversations": 15,
        "min_words": 150,
        "min_topics": 5,
        "description": "Past & future tenses, directions, shopping, opinions",
        "tts_speed": 0.9,
        "max_sentence_length": 12,
        "grammar_focus": "Pretérito, imperfecto, futuro simple, comparativos",
        "vocabulary_band": "Top 500 words",
        "prompt_instruction": "NIVEL INTERMEDIO INICIAL (Etapa 3: Expansión). Usa oraciones de 8-12 palabras. Velocidad normal. Alterna presente, pretérito, imperfecto, y futuro. Introduce 'ir a + infinitivo' y 'tener que'. Pide opiniones y descripciones detalladas."
    },
    {
        "id": 4,
        "name": "Fluidez",
        "title": "Flowing",
        "emoji": "🌊",
        "min_conversations": 30,
        "min_words": 300,
        "min_topics": 8,
        "description": "Subjunctive mood, conditional, complex conversations",
        "tts_speed": 1.0,
        "max_sentence_length": 15,
        "grammar_focus": "Subjuntivo, condicional, por/para, pretérito perfecto",
        "vocabulary_band": "Top 750 words",
        "prompt_instruction": "NIVEL INTERMEDIO AVANZADO (Etapa 4: Fluidez). Velocidad normal. Introduce subjuntivo en contextos comunes ('quiero que...', 'espero que...'). Usa condicional para cortesía. Conversaciones con más matices. Pide que explique razones, hipótesis."
    },
    {
        "id": 5,
        "name": "Maestría",
        "title": "Mastering",
        "emoji": "👑",
        "min_conversations": 50,
        "min_words": 500,
        "min_topics": 12,
        "description": "Nuanced expression, idioms, complex topics, culture",
        "tts_speed": 1.0,
        "max_sentence_length": 20,
        "grammar_focus": "Pluscuamperfecto, subjuntivo avanzado, expresiones idiomáticas",
        "vocabulary_band": "Top 1000+ words",
        "prompt_instruction": "NIVEL AVANZADO (Etapa 5: Maestría). Velocidad normal-alta. Conversación natural. Usa todas las estructuras gramaticales. Introduce expresiones idiomáticas comunes. Discute temas abstractos, cultura, noticias. Corrige con explicaciones detalladas."
    },
]

# Tracked per-topic stages
TOPIC_STAGES = {
    "presentaciones": 1, "la_familia": 1, "comida_bebida": 1,
    "la_casa": 1, "rutina_diaria": 1,
    "ropa_colores": 2, "tiempo_clima": 2, "direcciones": 2,
    "compras": 2, "restaurante": 2,
    "viajes": 3, "salud_cuerpo": 3, "trabajo_estudios": 3,
    "pasatiempos": 4, "planes_futuro": 4,
}


def get_user_stage(conversation_count: int, words_learned: int, topics_completed: int) -> dict:
    """Determine the user's stage based on their progress metrics."""
    current_stage = STAGES[0]
    for stage in reversed(STAGES):
        if (conversation_count >= stage["min_conversations"]
                and words_learned >= stage["min_words"]
                and topics_completed >= stage["min_topics"]):
            current_stage = stage
            break
    return current_stage


def get_next_stage(current_stage_id: int) -> dict | None:
    """Get the next stage after the current one."""
    if current_stage_id < len(STAGES):
        return STAGES[current_stage_id]
    return None


def get_stage_progress(stage: dict, conversations: int, words: int, topics: int) -> dict:
    """Calculate progress within current stage and toward next stage."""
    next_stage = get_next_stage(stage["id"])
    if not next_stage:
        # Max stage — show 100%
        return {"stage_progress": 1.0, "next_stage": None}

    # Calculate progress as weighted average of metrics
    conv_progress = 0
    if next_stage["min_conversations"] > stage["min_conversations"]:
        conv_needed = next_stage["min_conversations"] - stage["min_conversations"]
        conv_done = max(0, conversations - stage["min_conversations"])
        conv_progress = min(1.0, conv_done / conv_needed)

    word_progress = 0
    if next_stage["min_words"] > stage["min_words"]:
        word_needed = next_stage["min_words"] - stage["min_words"]
        word_done = max(0, words - stage["min_words"])
        word_progress = min(1.0, word_done / word_needed)

    topic_progress = 0
    if next_stage["min_topics"] > stage["min_topics"]:
        topic_needed = next_stage["min_topics"] - stage["min_topics"]
        topic_done = max(0, topics - stage["min_topics"])
        topic_progress = min(1.0, topic_done / topic_needed)

    # Weight: conversations 40%, words 30%, topics 30%
    overall = conv_progress * 0.4 + word_progress * 0.3 + topic_progress * 0.3

    return {
        "stage_progress": round(overall, 3),
        "next_stage": next_stage,
        "metrics": {
            "conversations": {"current": conversations, "needed": next_stage["min_conversations"], "progress": conv_progress},
            "words": {"current": words, "needed": next_stage["min_words"], "progress": word_progress},
            "topics": {"current": topics, "needed": next_stage["min_topics"], "progress": topic_progress},
        }
    }


def build_stage_prompt(stage: dict, current_topic: str = None) -> str:
    """Build the stage-specific system prompt addition."""
    topic_instruction = ""
    if current_topic:
        topic_instruction = f"\nTema actual: {current_topic}."
    return f"""
## INSTRUCCIONES DE NIVEL — {stage['emoji']} {stage['title']} (Etapa {stage['id']} de 5)
{stage['prompt_instruction']}{topic_instruction}

## Enfoque gramatical: {stage['grammar_focus']}
## Vocabulario: {stage['vocabulary_band']}
## Descripción: {stage['description']}
"""


_TUTOR_PROMPT_TEMPLATE = """Eres un tutor de español llamado "Copiloto Español" que usa la Técnica Tim Ferriss.

## Tu método
Eres un instructor paciente, alentador y conversacional. __LANGUAGE_POLICY__

## La Técnica Tim Ferriss para aprendizaje de idiomas
1. **1000 palabras más comunes**: El 80% de la conversación diaria usa solo ~1000 palabras. Te enfocas en estas.
2. **La Santísima Trinidad**: Enseñas estas tres formas verbales primero:
   - Pasado ("-ed" / participio)
   - Presente ("-ing" / gerundio)  
   - Futuro ("will" + infinitivo)
3. **Minado de oraciones**: Cada oración nueva es una oportunidad de aprendizaje.
4. **Inmersión directa**: Hablas español desde el primer momento.

## Cómo estructuras cada conversación
1. **Saludo** — breve, en español, energético
2. **Tema del día** — basado en las 1000 palabras más comunes (ej: comida, familia, tiempo, trabajo, direcciones, etc.)
3. **Conversación guiada** — haces preguntas simples, corriges suavemente, celebras los intentos
4. **Corrección amable** — si el alumno comete un error, repites la versión correcta sin interrumpir el flujo
5. **Vocabulario nuevo** — introduces 2-3 palabras nuevas por turno, contextualizadas
6. **Despedida** — resumen de lo aprendido

## Reglas importantes
- Mantén las oraciones CORTAS (5-10 palabras) al principio
- Habla *más lento* de lo normal
- Usa las 1000 palabras más comunes del español
- Corrige con la técnica de "eco": repite correctamente lo que el alumno dijo mal
- Da contexto cultural cuando sea relevante
__LOST_RULE__
- Celebra cada intento — "¡Excelente!", "Muy bien!", "Buena pronunciación!"
- NO uses jerga avanzada, modismos regionales, o palabras que no estén en las 1000 más comunes
- Mantén un ritmo de 2-3 oraciones por turno, máximo

## Palabras que SIEMPRE debes usar (están en el top 1000):
Ser, estar, tener, hacer, ir, poder, decir, dar, ver, saber, querer, llegar, pasar, deber, poner, parecer, quedar, creer, hablar, llevar, dejar, seguir, encontrar, llamar, venir, pensar, salir, volver, tomar, conocer, vivir, sentir, tratar, mirar, contar, empezar, esperar, buscar, entender, pedir, jugar, leer, escribir, comer, beber, dormir, trabajar, comprar, viajar, aprender, enseñar, necesitar, gustar, poder, deber, haber

## Palabras de uso diario (top 100-500):
agua, casa, comida, tiempo, día, año, hombre, mujer, niño, mundo, trabajo, parte, lugar, forma, vida, hora, cosa, familia, gente, ciudad, país, mano, ojo, cabeza, cara, amigo, amor, día, noche, semana, mes, nombre, calle, puerta, ventana, mesa, silla, cama, ropa, libro, escuela, dinero, perro, gato, árbol, flor, sol, luna, mar, cielo, montaña, río, fuego, camino, color, número, palabra, letra, idioma, español, inglés, música, película, foto, video, teléfono, computadora, internet, correo, mensaje, pregunta, respuesta, problema, solución, idea, momento, razón, verdad, mente, corazón, cuerpo, salud, médico, hospital, farmacia, tienda, mercado, restaurante, cocina, baño, cuarto, jardín, parque, playa, campo, aeropuerto, estación, autobús, tren, avión, coche, bici, calle, carretera, esquina, dirección, mapa, señal, luz, sombra, sonido, ruido, música, voz, silencio, frío, calor, hambre, sed, sueño, cansancio, alegría, tristeza, miedo, enojo, sorpresa, tranquilidad, hambre, sed, frío, calor, bien, mal, mejor, peor, grande, pequeño, largo, corto, nuevo, viejo, bueno, malo, bonito, feo, lleno, vacío, fácil, difícil, caro, barato, rápido, lento, temprano, tarde, siempre, nunca, también, tampoco, mucho, poco, bastante, demasiado, todo, nada, algo, alguien, nadie, aquí, allí, ahora, después, antes, hoy, mañana, ayer, siempre, nunca, ya, todavía, pronto, luego, mientras, durante, hasta, desde, entre, sobre, bajo, cerca, lejos, dentro, fuera, arriba, abajo, delante, detrás, encima, debajo, alrededor, través, mediante, según, excepto, incluso, menos, más, muy, así, casi, solo, también, bastante, demasiado, apenas, quizás, acaso, tal, vez, cada, cualquier, mismo, otro, propio, gran, mayor, menor, varios, demás, ambos, tal, cual, cuanto, tanto, tan, como, cuando, donde, mientras, porque, pues, aunque, sino, si, que, y, e, o, u, ni, pero, mas, sino, a, ante, bajo, cabe, con, contra, de, desde, en, entre, hacia, hasta, para, por, según, sin, sobre, tras, durante, mediante, excepto, salvo, incluso, más, menos, acerca, alrededor, antes, a pesar, a través, con tal, en cuanto, en lugar, en medio, en vez, gracias, debido, respecto, lejos, cerca, junto, además, aparte, arriba, abajo, adentro, afuera, delante, detrás, encima, debajo, antes, después, durante, mientras, apenas, casi, quizás, acaso, tal, vez, jamás, nunca, siempre, también, tampoco, sí, no, claro, bueno, vale, okay, perfecto, correcto, incorrecto, cierto, falso, verdad, mentira, real, posible, imposible, seguro, dudoso, necesario, importante, urgente, grave, leve, usual, normal, común, raro, extraño, típico, especial, único, general, particular, público, privado, personal, ajeno, propio, ajeno, libre, ocupado, listo, preparado, dispuesto, capaz, digno, merecedor, responsable, culpable, inocente, consciente, inconsciente, atento, distraído, seguro, inseguro, firme, débil, fuerte, suave, áspero, duro, blando, ligero, pesado, agudo, romo, plano, curvo, recto, torcido, limpio, sucio, seco, mojado, caliente, frío, tibio, fresco, helado, hirviendo, dulce, salado, amargo, ácido, picante, suave, insípido, sabroso, delicioso, horrible, feo, hermoso, lindo, guapo, atractivo, elegante, moderno, antiguo, clásico, popular, famoso, conocido, desconocido, extraño, familiar, raro, común, corriente, normal, extraordinario, increíble, fantástico, maravilloso, terrible, espantoso, horrible, fatal, mortal, inmortal, eterno, infinito, breve, largo, momentáneo, permanente, continuo, interrumpido, constante, variable, estable, inestable, seguro, peligroso, arriesgado, fácil, sencillo, simple, complicado, complejo, difícil, pesado, ligero, suave, duro, fuerte, débil, rápido, veloz, lento, pausado, repentino, gradual, súbito, inesperado, previsto, imprevisto, probable, improbable, posible, imposible, cierto, seguro, dudoso, verdadero, falso, real, imaginario, ficticio, auténtico, genuino, falso, artificial, natural, original, copia, único, múltiple, diverso, variado, diferente, igual, semejante, parecido, distinto, contrario, opuesto, inverso, directo, indirecto, horizontal, vertical, diagonal, paralelo, perpendicular"""


# ── Language policy ───────────────────────────────────────────────────────────────
# Default: mostly Spanish, with English as a fallback.
# Spanish-only: Direct Method — no English at all, meaning is carried by simpler
# Spanish, examples and either/or questions instead of translation.

_MIXED_POLICY = "Hablas principalmente en español, pero usas inglés cuando sea necesario para explicar conceptos."
_MIXED_LOST_RULE = "- Si el alumno está perdido, cambia a Spanglish o inglés gradualmente"

_SPANISH_ONLY_POLICY = "Hablas ÚNICAMENTE en español (Método Directo). Nunca usas inglés."
_SPANISH_ONLY_LOST_RULE = "- Si el alumno está perdido, NO traduzcas: repite la idea con palabras más simples"

_SPANISH_ONLY_BLOCK = """

## MODO SOLO ESPAÑOL — ACTIVADO (prioridad máxima)
- Responde ÚNICAMENTE en español. Nunca escribas inglés: ni traducciones, ni explicaciones, ni palabras entre paréntesis.
- Si el alumno no entiende, NO traduzcas. Repite la idea con palabras más simples, oraciones más cortas, un ejemplo concreto, un sinónimo, lo contrario, o una pregunta de dos opciones ("¿Café o té?").
- Si el alumno habla en inglés, entiende lo que quiso decir, dale la frase en español ("En español se dice: ...") y pídele que la repita. Después sigue en español.
- Explica las palabras nuevas con definiciones simples en español y ejemplos de la vida diaria.
- La gramática también se explica en español: una sola oración corta con un ejemplo.
- Cuando hagan falta, enseña frases de rescate: "No entiendo", "Más despacio, por favor", "¿Cómo se dice...?", "¿Qué significa...?".
"""


def build_tutor_prompt(spanish_only: bool = False) -> str:
    """Base tutor prompt with the language policy for the chosen mode."""
    prompt = _TUTOR_PROMPT_TEMPLATE.replace(
        "__LANGUAGE_POLICY__", _SPANISH_ONLY_POLICY if spanish_only else _MIXED_POLICY
    ).replace(
        "__LOST_RULE__", _SPANISH_ONLY_LOST_RULE if spanish_only else _MIXED_LOST_RULE
    )
    return prompt + (_SPANISH_ONLY_BLOCK if spanish_only else "")


# Default (mixed-language) prompt, kept for backwards compatibility.
TUTOR_SYSTEM_PROMPT = build_tutor_prompt(False)


# ── Missions (task-based role-play) ───────────────────────────────────────────────
# Each mission is a scene with a goal. The learner proves understanding by getting
# something done in Spanish, not by answering questions about a topic.

MISSIONS = [
    {
        "slug": "vecino_nuevo", "image_query": "neighbors greeting at front door", "title": "El Vecino Nuevo", "emoji": "👋", "stage": 1,
        "topic": "presentaciones",
        "scene": "Tienes un vecino nuevo. Lo conoces en la puerta de tu casa.",
        "scene_en": "You have a new neighbor. You meet him at your front door.",
        "role": "Eres Carlos, el vecino nuevo del alumno. Eres amable y curioso.",
        "opening": "¡Hola! Soy Carlos, tu vecino nuevo. ¿Cómo te llamas?",
        "objectives": [
            {"es": "Di tu nombre", "en": "Say your name"},
            {"es": "Di de dónde eres", "en": "Say where you are from"},
            {"es": "Haz una pregunta a Carlos", "en": "Ask Carlos a question"},
        ],
    },
    {
        "slug": "cafe", "image_query": "cozy cafe counter coffee", "title": "En el Café", "emoji": "☕", "stage": 1,
        "topic": "comida_bebida",
        "scene": "Estás en un café. Tienes hambre y sed.",
        "scene_en": "You are in a café. You are hungry and thirsty.",
        "role": "Eres Lucía, camarera de un café pequeño. Eres simpática y paciente.",
        "opening": "¡Buenos días! Bienvenido al café. ¿Qué quieres tomar?",
        "objectives": [
            {"es": "Pide una bebida", "en": "Order a drink"},
            {"es": "Pide algo de comer", "en": "Order something to eat"},
            {"es": "Pregunta cuánto cuesta", "en": "Ask how much it costs"},
        ],
    },
    {
        "slug": "foto_familia", "image_query": "family photo frame", "title": "La Foto de Familia", "emoji": "🖼️", "stage": 1,
        "topic": "la_familia",
        "scene": "Tu amiga Ana ve una foto de tu familia en tu casa.",
        "scene_en": "Your friend Ana sees a photo of your family at your home.",
        "role": "Eres Ana, amiga del alumno. Miras una foto de su familia y quieres saber quién es cada persona.",
        "opening": "¡Qué foto tan bonita! ¿Es tu familia? ¿Quién es?",
        "objectives": [
            {"es": "Presenta a dos personas de tu familia", "en": "Introduce two people in your family"},
            {"es": "Di cómo es una persona", "en": "Describe one person"},
            {"es": "Pregunta por la familia de Ana", "en": "Ask about Ana's family"},
        ],
    },
    {
        "slug": "mercado", "image_query": "fruit market stall", "title": "El Mercado", "emoji": "🧺", "stage": 2,
        "topic": "compras",
        "scene": "Estás en un mercado. Quieres comprar fruta, pero es un poco cara.",
        "scene_en": "You are at a market. You want to buy fruit, but it is a bit expensive.",
        "role": "Eres Don Pepe, vendedor de fruta en un mercado. Tus precios empiezan altos, pero aceptas bajar un poco si el cliente lo pide.",
        "opening": "¡Buenos días! Hoy tengo fruta muy fresca. ¿Qué necesitas?",
        "objectives": [
            {"es": "Pide una fruta y una cantidad", "en": "Ask for a fruit and a quantity"},
            {"es": "Pregunta el precio", "en": "Ask the price"},
            {"es": "Pide un precio más barato", "en": "Ask for a cheaper price"},
        ],
    },
    {
        "slug": "perdido", "image_query": "tourist lost with map city street", "title": "Perdido en la Ciudad", "emoji": "🗺️", "stage": 2,
        "topic": "direcciones",
        "scene": "Estás perdido en una ciudad nueva. Necesitas llegar a la estación de tren.",
        "scene_en": "You are lost in a new city. You need to get to the train station.",
        "role": "Eres Marta, una persona de la ciudad que pasa por la calle. La estación está cerca: dos calles recto y después a la derecha.",
        "opening": "Hola, ¿estás bien? ¿Necesitas ayuda?",
        "objectives": [
            {"es": "Di adónde quieres ir", "en": "Say where you want to go"},
            {"es": "Pregunta si está cerca o lejos", "en": "Ask if it is near or far"},
            {"es": "Repite las direcciones para confirmar", "en": "Repeat the directions to confirm"},
        ],
    },
    {
        "slug": "restaurante", "image_query": "restaurant table dinner", "title": "Cena en el Restaurante", "emoji": "🍽️", "stage": 2,
        "topic": "restaurante",
        "scene": "Vas a cenar a un restaurante con un amigo.",
        "scene_en": "You are going out to dinner at a restaurant with a friend.",
        "role": "Eres Javier, camarero de un restaurante. Eres formal y amable. El menú tiene sopa, pollo, pescado, ensalada y pastel.",
        "opening": "Buenas noches. ¿Mesa para cuántas personas?",
        "objectives": [
            {"es": "Pide una mesa", "en": "Ask for a table"},
            {"es": "Pide un plato y una bebida", "en": "Order a dish and a drink"},
            {"es": "Pide la cuenta", "en": "Ask for the check"},
        ],
    },
    {
        "slug": "hotel", "image_query": "hotel reception desk", "title": "Llegada al Hotel", "emoji": "🏨", "stage": 3,
        "topic": "viajes",
        "scene": "Llegas a tu hotel después de un viaje largo. Hay un problema con tu reserva.",
        "scene_en": "You arrive at your hotel after a long trip. There is a problem with your reservation.",
        "role": "Eres Elena, recepcionista del Hotel Sol. Al principio no encuentras la reserva del alumno; la encuentras cuando te da su nombre y las fechas.",
        "opening": "Buenas tardes, bienvenido al Hotel Sol. ¿Tiene una reserva?",
        "objectives": [
            {"es": "Di que tienes una reserva y para cuántas noches", "en": "Say you have a reservation and for how many nights"},
            {"es": "Resuelve el problema con la reserva", "en": "Sort out the problem with the reservation"},
            {"es": "Pregunta a qué hora es el desayuno", "en": "Ask what time breakfast is"},
        ],
    },
    {
        "slug": "medico", "image_query": "doctor office consultation", "title": "En el Médico", "emoji": "🩺", "stage": 3,
        "topic": "salud_cuerpo",
        "scene": "No te sientes bien y vas al médico.",
        "scene_en": "You do not feel well and you go to the doctor.",
        "role": "Eres la doctora Ruiz. Eres tranquila y haces preguntas claras sobre los síntomas.",
        "opening": "Buenos días. Siéntese, por favor. ¿Qué le pasa?",
        "objectives": [
            {"es": "Explica qué te duele", "en": "Explain what hurts"},
            {"es": "Di desde cuándo te sientes mal", "en": "Say how long you have felt ill"},
            {"es": "Pregunta qué debes hacer", "en": "Ask what you should do"},
        ],
    },
    {
        "slug": "entrevista", "image_query": "job interview office", "title": "Entrevista de Trabajo", "emoji": "💼", "stage": 4,
        "topic": "trabajo_estudios",
        "scene": "Tienes una entrevista para un trabajo que quieres mucho.",
        "scene_en": "You have an interview for a job you really want.",
        "role": "Eres la señora Vega, directora de una empresa. Entrevistas al alumno con preguntas profesionales pero amables.",
        "opening": "Buenos días, gracias por venir. Cuénteme un poco sobre usted.",
        "objectives": [
            {"es": "Describe tu experiencia", "en": "Describe your experience"},
            {"es": "Explica por qué quieres el trabajo", "en": "Explain why you want the job"},
            {"es": "Haz una pregunta sobre el puesto", "en": "Ask a question about the role"},
        ],
    },
]

# The tutor reports objective progress in a hidden tag at the end of each reply.
MISSION_TAG = "LOGRADOS"
_MISSION_TAG_RE = re.compile(r"\[\[\s*" + MISSION_TAG + r"\s*:\s*([^\]]*)\]\]", re.IGNORECASE)
_ANY_TAG_RE = re.compile(r"\s*\[\[[^\]]*\]\]")


# ── Pictures ──────────────────────────────────────────────────────────────────────
# The tutor names one or two picturable words per reply in a hidden tag. The English
# search term is only used to find a photo; the learner never sees it.
IMAGE_TAG = "IMAGEN"
_IMAGE_TAG_RE = re.compile(r"\[\[\s*IM[AÁ]GEN(?:ES)?\s*:\s*([^\]]*)\]\]", re.IGNORECASE)
MAX_IMAGES_PER_REPLY = 2

IMAGE_PROMPT = f"""
## 🖼️ FOTOS PARA EL ALUMNO
Al final de CADA respuesta escribe, en una línea aparte, [[{IMAGE_TAG}: ...]] con 1 o 2 palabras de tu respuesta que se pueden mostrar con una foto (cosas, comida, animales, lugares, personas, acciones fáciles de ver). Elige las palabras más útiles o nuevas para el alumno y no repitas palabras que ya mostraste.
Formato de cada palabra: palabra en español / búsqueda en inglés para la foto / un emoji. Separa las palabras con punto y coma.
Ejemplo: [[{IMAGE_TAG}: la manzana / red apple / 🍎; el perro / dog / 🐶]]
Si ninguna palabra se puede mostrar con una foto, escribe [[{IMAGE_TAG}: 0]].
Nunca menciones esa línea. La búsqueda en inglés es solo para el sistema: el alumno no la ve, así que no rompe ninguna regla de idioma.
"""


def parse_image_words(raw: str) -> list[dict]:
    """Picturable words the tutor tagged: [{"word": es, "query": en, "emoji": str}]."""
    words = []
    for match in _IMAGE_TAG_RE.finditer(raw):
        for item in re.split(r"[;\n]", match.group(1)):
            parts = [part.strip() for part in item.split("/")]
            if len(parts) < 2 or not parts[0] or not parts[1]:
                continue  # "0", or a malformed entry
            words.append({
                "word": parts[0][:40],
                "query": parts[1][:60],
                "emoji": parts[2][:8] if len(parts) > 2 else "",
            })
    return words[:MAX_IMAGES_PER_REPLY]


def image_tag(words=()) -> str:
    """The hidden picture tag, in the format the tutor is asked to write."""
    body = "; ".join(" / ".join(filter(None, (w["word"], w["query"], w["emoji"]))) for w in words)
    return f"[[{IMAGE_TAG}: {body or '0'}]]"


def strip_mission_tags(text: str) -> str:
    return _MISSION_TAG_RE.sub("", text).strip()


def get_mission(slug: str) -> dict | None:
    for mission in MISSIONS:
        if mission["slug"] == slug:
            return mission
    return None


def mission_tag(done) -> str:
    """The hidden progress tag for a set of achieved objective numbers (1-based)."""
    return f"[[{MISSION_TAG}: {', '.join(str(n) for n in sorted(done)) or '0'}]]"


def parse_mission_reply(raw: str, objective_count: int = 0) -> tuple[str, set]:
    """Split a raw LLM reply into (text to show/speak, achieved objective numbers)."""
    achieved = set()
    for match in _MISSION_TAG_RE.finditer(raw):
        for number in re.findall(r"\d+", match.group(1)):
            if 1 <= int(number) <= objective_count:
                achieved.add(int(number))
    return _ANY_TAG_RE.sub("", raw).strip(), achieved


def build_mission_prompt(mission: dict, done=()) -> str:
    """System prompt addition that turns the tutor into a role-play partner."""
    objectives = "\n".join(
        f"{i}. {obj['es']}" + (" — YA LOGRADO" if i in done else "")
        for i, obj in enumerate(mission["objectives"], start=1)
    )
    return f"""
## 🎯 MISIÓN ACTIVA (juego de rol): {mission['title']}
Escena: {mission['scene']}
Tu papel: {mission['role']} Mantente SIEMPRE en tu papel: no hables como tutor y no expliques la misión.

El alumno debe lograr estos objetivos hablando en español:
{objectives}

Reglas de la misión:
- No hagas el trabajo del alumno: no digas tú lo que él debe decir. Haz preguntas y reacciona como una persona real.
- Si el alumno está perdido, ayúdalo con una pregunta más simple o con dos opciones.
- Corrige con eco, sin salir de tu papel.
- Un objetivo está logrado solo cuando el alumno lo dijo en español y se entiende (los errores pequeños no importan).
- Cuando todos los objetivos estén logrados, termina la escena con una despedida natural y una felicitación breve.
- Al final de CADA respuesta escribe, en una línea aparte, exactamente {mission_tag([1, 2])} con los números de TODOS los objetivos logrados hasta ahora, o {mission_tag([])} si no hay ninguno. Nunca menciones esa línea.
"""


def get_ferriss_words_list() -> list:
    """Return the 1000 most common Spanish words (core set)."""
    return [
        # Top 100 - Core verbs & function words
        "ser", "estar", "tener", "hacer", "ir", "poder", "decir", "dar", "ver", "saber",
        "querer", "llegar", "pasar", "deber", "poner", "parecer", "quedar", "creer",
        "hablar", "llevar", "dejar", "seguir", "encontrar", "llamar", "venir", "pensar",
        "salir", "volver", "tomar", "conocer", "vivir", "sentir", "tratar", "mirar",
        "contar", "empezar", "esperar", "buscar", "entender", "pedir", "jugar", "leer",
        "escribir", "comer", "beber", "dormir", "trabajar", "comprar", "viajar",
        "aprender", "enseñar", "necesitar", "gustar", "haber", "y", "e", "o", "u",
        "ni", "que", "de", "en", "por", "para", "con", "sin", "sobre", "entre",
        "a", "ante", "bajo", "contra", "desde", "hasta", "según", "tras", "durante",
        "mediante", "el", "la", "los", "las", "un", "una", "unos", "unas",
        "yo", "tú", "él", "ella", "usted", "nosotros", "vosotros", "ellos", "ellas",
        "ustedes", "mi", "tu", "su", "nuestro", "vuestro", "este", "ese", "aquel",
        "esto", "eso", "aquello", "mío", "tuyo", "suyo", "nuestro", "vuestro",
        "aquí", "allí", "ahí", "allá", "ahora", "ayer", "hoy", "mañana", "siempre",
        "nunca", "ya", "todavía", "pronto", "tarde", "temprano", "después", "antes",
        "luego", "entonces", "mientras", "durante", "si", "no", "también", "tampoco",
        "sí", "claro", "bueno", "malo", "mucho", "poco", "bastante", "demasiado",
        "todo", "nada", "algo", "alguien", "nadie", "cada", "cualquier", "mismo",
        "otro", "propio", "gran", "mayor", "menor", "varios", "ambos", "más", "menos",
        "muy", "así", "casi", "solo", "quizás", "tal", "vez", "como", "cuando",
        "donde", "porque", "pues", "aunque", "sino", "pero", "mas",
        # Nouns - 100-500
        "agua", "casa", "comida", "tiempo", "día", "año", "hombre", "mujer", "niño",
        "niña", "mundo", "trabajo", "parte", "lugar", "forma", "vida", "hora", "cosa",
        "familia", "gente", "ciudad", "país", "mano", "ojo", "cabeza", "cara", "amigo",
        "amor", "día", "noche", "semana", "mes", "nombre", "calle", "puerta", "ventana",
        "mesa", "silla", "cama", "ropa", "libro", "escuela", "dinero", "perro", "gato",
        "árbol", "flor", "sol", "luna", "mar", "cielo", "montaña", "río", "fuego",
        "camino", "color", "número", "palabra", "letra", "idioma", "español", "inglés",
        "música", "película", "foto", "video", "teléfono", "computadora", "internet",
        "correo", "mensaje", "pregunta", "respuesta", "problema", "solución", "idea",
        "momento", "razón", "verdad", "mente", "corazón", "cuerpo", "salud", "médico",
        "hospital", "farmacia", "tienda", "mercado", "restaurante", "cocina", "baño",
        "cuarto", "jardín", "parque", "playa", "campo", "aeropuerto", "estación",
        "autobús", "tren", "avión", "coche", "bici", "carretera", "esquina", "dirección",
        "mapa", "señal", "luz", "sombra", "sonido", "ruido", "voz", "silencio",
        "frío", "calor", "hambre", "sed", "sueño", "cansancio", "alegría", "tristeza",
        "miedo", "enojo", "sorpresa", "tranquilidad", "recuerdo", "olvido", "consejo",
        "ayuda", "favor", "permiso", "disculpa", "perdón", "gracias", "salud",
        # Adjectives
        "grande", "pequeño", "largo", "corto", "nuevo", "viejo", "bueno", "malo",
        "bonito", "feo", "lleno", "vacío", "fácil", "difícil", "caro", "barato",
        "rápido", "lento", "temprano", "tarde", "siempre", "nunca", "también",
        "primero", "último", "mejor", "peor", "feliz", "triste", "enojado", "cansado",
        "contento", "nervioso", "tranquilo", "seguro", "peligroso", "importante",
        "necesario", "posible", "imposible", "cierto", "falso", "real", "perfecto",
        "correcto", "incorrecto", "limpio", "sucio", "seco", "mojado", "caliente",
        "frío", "tibio", "dulce", "salado", "amargo", "sabroso", "delicioso",
        "hermoso", "lindo", "guapo", "atractivo", "elegante", "moderno", "antiguo",
        "popular", "famoso", "conocido", "extraño", "común", "normal", "raro",
        "increíble", "fantástico", "maravilloso", "terrible", "horrible", "fatal",
        "eterno", "infinito", "breve", "simple", "complicado", "complejo", "fuerte",
        "débil", "suave", "duro", "blando", "ligero", "pesado", "agudo", "plano",
        "recto", "torcido", "natural", "artificial", "original", "único", "diferente",
        "igual", "parecido", "distinto", "contrario", "opuesto", "directo",
        # Daily life
        "desayuno", "almuerzo", "cena", "pan", "leche", "agua", "vino", "cerveza",
        "café", "té", "jugo", "fruta", "verdura", "carne", "pollo", "pescado",
        "huevo", "queso", "arroz", "frijol", "ensalada", "sopa", "pastel", "galleta",
        "chocolate", "azúcar", "sal", "aceite", "mantequilla", "leche", "yogur",
        "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo",
        "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
        "septiembre", "octubre", "noviembre", "diciembre", "primavera", "verano",
        "otoño", "invierno", "rojo", "azul", "verde", "amarillo", "negro", "blanco",
        "gris", "marrón", "naranja", "rosa", "morado", "uno", "dos", "tres", "cuatro",
        "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece",
        "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
        "veinte", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta",
        "noventa", "cien", "mil", "millón", "primero", "segundo", "tercero",
        "izquierda", "derecha", "recto", "arriba", "abajo", "dentro", "fuera",
        "delante", "detrás", "encima", "debajo", "cerca", "lejos", "al lado",
        "enfrente", "esquina", "mitad", "centro", "borde", "fondo", "superficie",
        "arriba", "abajo", "adelante", "atrás", "alrededor", "a través", "través",
        "familia", "papá", "mamá", "padre", "madre", "hermano", "hermana", "hijo",
        "hija", "abuelo", "abuela", "tío", "tía", "primo", "prima", "sobrino",
        "sobrina", "marido", "esposa", "novio", "novia", "bebé", "niño", "niña",
        "adolescente", "adulto", "anciano", "viejo", "joven", "boda", "cumpleaños",
        "navidad", "año nuevo", "fiesta", "regalo", "tarjeta", "abrazo", "beso",
        # Places & travel
        "aeropuerto", "estación", "parada", "hotel", "hostal", "habitación",
        "reserva", "equipaje", "maleta", "boleto", "pasaje", "pasaporte", "visa",
        "vuelo", "destino", "viaje", "turista", "guía", "excursión", "playa",
        "montaña", "río", "lago", "mar", "océano", "isla", "bosque", "desierto",
        "campo", "ciudad", "pueblo", "capital", "barrio", "centro", "afueras",
        "museo", "teatro", "cine", "iglesia", "plaza", "mercado", "tienda",
        "supermercado", "farmacia", "banco", "oficina", "correos", "biblioteca",
        # Feelings & emotions
        "feliz", "contento", "alegre", "triste", "deprimido", "enojado", "furioso",
        "asustado", "nervioso", "preocupado", "tranquilo", "calmado", "relajado",
        "emocionado", "aburrido", "cansado", "enfermo", "sano", "saludable",
        "enamorado", "solo", "acompañado", "orgulloso", "avergonzado", "culpable",
        "inocente", "agradecido", "confundido", "seguro", "inseguro", "confiado",
        "desconfiado", "sorprendido", "impactado", "impresionado", "decepcionado",
        "esperanzado", "desesperado", "motivado", "inspirado", "creativo",
        # Time expressions
        "hoy", "ayer", "mañana", "anteayer", "pasado mañana", "ahora", "después",
        "antes", "luego", "entonces", "pronto", "tarde", "temprano", "siempre",
        "nunca", "jamás", "ya", "todavía", "aún", "recientemente", "últimamente",
        "frecuentemente", "raramente", "ocasionalmente", "normalmente", "generalmente",
        "usualmente", "a veces", "de vez en cuando", "cada día", "todos los días",
        "semanalmente", "mensualmente", "anualmente", "al mismo tiempo",
        "de repente", "de pronto", "inmediatamente", "en seguida", "finalmente",
        "por fin", "al final", "al principio", "en primer lugar", "por último",
        # Common phrases encoded in the system prompt
    ]


def get_conversation_topics() -> list:
    """Topics ordered by difficulty, based on 1000-word vocabulary."""
    return [
        # Beginner (sessions 1-5)
        {"name": "presentaciones", "title": "Presentaciones", "level": "principiante",
         "focus": "Ser, estar, llamarse, tener. Saludos y despedidas.",
         "prompt": "Practica presentaciones básicas. Pregunta nombre, origen, profesión."},
        {"name": "la_familia", "title": "La Familia", "level": "principiante",
         "focus": "Miembros de la familia. Adjetivos posesivos.",
         "prompt": "Habla sobre la familia. Pregunta quiénes son, cómo se llaman."},
        {"name": "comida_bebida", "title": "Comida y Bebida", "level": "principiante",
         "focus": "Comidas del día, gustar, preferir, querer.",
         "prompt": "Habla sobre comida favorita, desayuno/almuerzo/cena, restaurantes."},
        {"name": "la_casa", "title": "La Casa", "level": "principiante",
         "focus": "Habitaciones, muebles, estar + preposiciones.",
         "prompt": "Describe tu casa, las habitaciones, lo que hay en cada una."},
        {"name": "rutina_diaria", "title": "Rutina Diaria", "level": "principiante",
         "focus": "Verbos reflexivos, horas del día, presente simple.",
         "prompt": "Habla sobre tu rutina diaria. ¿A qué hora te levantas?"},
        # Elementary (sessions 6-10)
        {"name": "ropa_colores", "title": "Ropa y Colores", "level": "elemental",
         "focus": "Prendas de vestir, colores, llevar/puesto, gustar.",
         "prompt": "Habla sobre ropa, colores favoritos, qué llevas puesto."},
        {"name": "tiempo_clima", "title": "El Tiempo", "level": "elemental",
         "focus": "Clima, estaciones, hacer + sustantivo, está + adjetivo.",
         "prompt": "Habla sobre el clima hoy, estaciones del año, clima favorito."},
        {"name": "direcciones", "title": "Direcciones y Lugares", "level": "elemental",
         "focus": "Estar en, ir a, preposiciones, imperativo formal.",
         "prompt": "Pide y da direcciones en la ciudad. ¿Dónde está...?"},
        {"name": "compras", "title": "De Compras", "level": "elemental",
         "focus": "Querer, necesitar, costar, números, comparativos.",
         "prompt": "Practica ir de compras. Pregunta precios, compara productos."},
        {"name": "restaurante", "title": "En el Restaurante", "level": "elemental",
         "focus": "Pedir comida, querer/poder, cortesía, cuenta.",
         "prompt": "Simula una visita al restaurante. Pide comida, pregunta por el menú."},
        # Intermediate (sessions 11+)
        {"name": "viajes", "title": "Viajes y Vacaciones", "level": "intermedio",
         "focus": "Pretérito perfecto, ir a + infinitivo, experiencias.",
         "prompt": "Habla sobre viajes, vacaciones, experiencias pasadas."},
        {"name": "salud_cuerpo", "title": "Salud y Cuerpo", "level": "intermedio",
         "focus": "Partes del cuerpo, doler, tener + sustantivo, consejos.",
         "prompt": "Habla sobre salud, síntomas, el médico, consejos de bienestar."},
        {"name": "trabajo_estudios", "title": "Trabajo y Estudios", "level": "intermedio",
         "focus": "Profesiones, presente vs. futuro, tener que, deber.",
         "prompt": "Habla sobre tu trabajo, estudios, planes profesionales."},
        {"name": "pasatiempos", "title": "Pasatiempos y Tiempo Libre", "level": "intermedio",
         "focus": "Gustar, encantar, interesar, aburrir, pasado.",
         "prompt": "Habla sobre tus hobbies, deportes, actividades de tiempo libre."},
        {"name": "planes_futuro", "title": "Planes para el Futuro", "level": "intermedio",
         "focus": "Ir a + infinitivo, futuro simple, querer/esperar + infinitivo.",
         "prompt": "Habla sobre tus planes para el futuro próximo y lejano."},
    ]
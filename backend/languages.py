"""Languages, the countries each can be practiced in, and difficulty levels."""


def _flag(iso2: str) -> str:
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in iso2)


def _language(code, name, native, countries, script="latin", note=""):
    """countries: "ISO2:Name" entries; the first is the default."""
    return {
        "code": code, "name": name, "native": native, "script": script, "note": note,
        "countries": [
            {"id": iso, "name": cname, "flag": _flag(iso), "locale": f"{code}-{iso}"}
            for iso, cname in (c.split(":") for c in countries)
        ],
    }


_LANGUAGES = [
    _language("es", "Spanish", "Español", [
        "MX:Mexico", "ES:Spain", "CO:Colombia", "AR:Argentina", "CR:Costa Rica", "PE:Peru", "CL:Chile",
        "EC:Ecuador", "GT:Guatemala", "CU:Cuba", "DO:Dominican Republic", "BO:Bolivia", "HN:Honduras",
        "PY:Paraguay", "SV:El Salvador", "NI:Nicaragua", "PA:Panama", "UY:Uruguay", "VE:Venezuela",
        "PR:Puerto Rico"]),
    _language("fr", "French", "Français", ["FR:France", "CA:Canada (Québec)", "BE:Belgium", "CH:Switzerland", "SN:Senegal"]),
    _language("it", "Italian", "Italiano", ["IT:Italy"]),
    _language("pt", "Portuguese", "Português", ["BR:Brazil", "PT:Portugal"]),
    _language("de", "German", "Deutsch", ["DE:Germany", "AT:Austria", "CH:Switzerland"]),
    _language("nl", "Dutch", "Nederlands", ["NL:Netherlands", "BE:Belgium"]),
    _language("sv", "Swedish", "Svenska", ["SE:Sweden"]),
    _language("pl", "Polish", "Polski", ["PL:Poland"]),
    _language("el", "Greek", "Ελληνικά", ["GR:Greece", "CY:Cyprus"], script="greek"),
    _language("tr", "Turkish", "Türkçe", ["TR:Türkiye"]),
    _language("ru", "Russian", "Русский", ["RU:Russia", "KZ:Kazakhstan"], script="cyrillic"),
    _language("uk", "Ukrainian", "Українська", ["UA:Ukraine"], script="cyrillic"),
    _language("ja", "Japanese", "日本語", ["JP:Japan"], script="japanese"),
    _language("ko", "Korean", "한국어", ["KR:South Korea"], script="hangul"),
    _language("zh", "Mandarin Chinese", "中文", ["CN:China", "TW:Taiwan", "SG:Singapore"], script="chinese",
              note="Use simplified characters, except traditional characters in Taiwan."),
    _language("hi", "Hindi", "हिन्दी", ["IN:India"], script="devanagari"),
    _language("ar", "Arabic", "العربية", ["EG:Egypt", "SA:Saudi Arabia", "AE:United Arab Emirates", "MA:Morocco", "JO:Jordan"],
              script="arabic", note="Use the everyday spoken dialect of the country, written in Arabic script."),
    _language("id", "Indonesian", "Bahasa Indonesia", ["ID:Indonesia"]),
    _language("vi", "Vietnamese", "Tiếng Việt", ["VN:Vietnam"]),
    _language("th", "Thai", "ไทย", ["TH:Thailand"], script="thai"),
]

LANGUAGES = {lang["code"]: lang for lang in _LANGUAGES}

LEVELS = {
    "beginner": {
        "name": "Beginner",
        "speech_rate": 0.8,
        "style": "The learner is a BEGINNER. Speak like a patient local talking to a tourist who knows very "
                 "little of the language: one short sentence at a time, present tense, only very common words. "
                 "If they seem lost, rephrase more simply. Suggested phrases must be very short and simple.",
    },
    "intermediate": {
        "name": "Intermediate",
        "speech_rate": 0.92,
        "style": "The learner is INTERMEDIATE. Speak clearly and naturally in 1-2 sentences. Past and future "
                 "tenses are fine. Suggested phrases can be full, polite sentences.",
    },
    "advanced": {
        "name": "Advanced",
        "speech_rate": 1.0,
        "style": "The learner is ADVANCED. Speak the way you really would: natural pace, colloquial, local "
                 "expressions. Once or twice, add a realistic small complication (something is sold out, "
                 "there is a delay, you need more information) so they have to adapt.",
    },
}


def get_country(language: dict, country_id: str) -> dict | None:
    return next((c for c in language["countries"] if c["id"] == country_id), None)

"""Compact constructor for scenario packs."""


def S(id, emoji, avatar, title, who, intro, goals, opening, d=1):
    """One scenario. Everything is written in English; the app renders it in any language.

    id       unique slug
    emoji    icon for the scenario card
    avatar   emoji face for the character
    title    what the learner is doing
    who      the character the AI plays: "Name, the role"
    intro    the situation, told to the learner in the second person
    goals    things the learner should get done, separated by "|"
    opening  what the character says first, in English; it is spoken in the target language
    d        difficulty: 1 easy, 2 medium, 3 hard
    """
    return {
        "id": id, "emoji": emoji, "avatar": avatar, "title": title, "character": who,
        "intro": intro, "goals": [g.strip() for g in goals.split("|")],
        "opening": opening, "difficulty": d,
    }

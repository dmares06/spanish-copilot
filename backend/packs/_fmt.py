"""Compact constructor for scenario packs."""


def S(id, emoji, avatar, title, who, intro, goals, es, en, d=1):
    """One scenario.

    id      unique slug
    emoji   icon for the scenario card
    avatar  emoji face for the character
    title   what the learner is doing
    who     the character the AI plays: "Name, the role"
    intro   the situation, told to the learner in the second person
    goals   things the learner should get done, separated by "|"
    es/en   the character's opening line and its translation
    d       difficulty: 1 easy, 2 medium, 3 hard
    """
    return {
        "id": id, "emoji": emoji, "avatar": avatar, "title": title, "character": who,
        "intro": intro, "goals": [g.strip() for g in goals.split("|")],
        "opening": {"es": es, "en": en}, "difficulty": d,
    }


def P(*pairs):
    """Phrase sheet: P(("Spanish", "English"), ...)."""
    return [{"es": es, "en": en} for es, en in pairs]

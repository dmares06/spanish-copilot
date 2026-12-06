"""Scenario packs: one module per category.

To add scenarios, append S(...) entries to a pack. To add a category, create a
module with CATEGORY and SCENARIOS and list it in PACKS below.
"""
from . import (adventure, culture, dating, food, health, home, shopping, social,
               transport, travel, tricky, work)

# Order shown in the app.
PACKS = [food, shopping, transport, travel, social, adventure, culture,
         home, health, dating, work, tricky]


def load_catalog():
    """Return (categories, scenarios), validated."""
    categories = [p.CATEGORY for p in PACKS]
    scenarios = [dict(s, category=p.CATEGORY["id"]) for p in PACKS for s in p.SCENARIOS]

    seen = set()
    for s in scenarios:
        assert s["id"] not in seen, f"duplicate scenario id: {s['id']}"
        seen.add(s["id"])
        assert s["difficulty"] in (1, 2, 3), s["id"]
        assert 2 <= len(s["goals"]) <= 4 and all(s["goals"]), s["id"]
        assert s["opening"] and s["intro"] and s["title"], s["id"]
    return categories, scenarios

"""Scenario packs: one module per category.

To add scenarios, append S(...) entries to a pack. To add a category, create a
module with CATEGORY, PHRASES and SCENARIOS and list it in PACKS below.
"""
from . import (adventure, culture, dating, food, health, home, shopping, social,
               transport, travel, tricky, work)
from ._classics import CLASSICS

# Order shown in the app.
PACKS = [food, shopping, transport, travel, social, adventure, culture,
         home, health, dating, work, tricky]

# The original ten scenarios keep their hand-written hints; this places them in the new catalog.
_CLASSIC_META = {
    "restaurant": ("food", "🤵"), "cafe": ("food", "👩"),
    "supermarket": ("shopping", "👩"), "market": ("shopping", "👩‍🌾"),
    "pharmacy": ("health", "👩‍⚕️"),
    "taxi": ("transport", "👨"), "directions": ("transport", "👩"), "bus": ("transport", "👨‍💼"),
    "hotel": ("travel", "👩‍💼"), "meeting": ("social", "🧑"),
}


def load_catalog():
    """Return (categories, scenarios), validated."""
    categories = [dict(p.CATEGORY, phrases=p.PHRASES) for p in PACKS]
    by_category = {c["id"]: [] for c in categories}

    for classic in CLASSICS:
        category, avatar = _CLASSIC_META[classic["id"]]
        by_category[category].append(dict(classic, category=category, avatar=avatar, difficulty=1))
    for pack in PACKS:
        cid = pack.CATEGORY["id"]
        by_category[cid].extend(dict(s, category=cid) for s in pack.SCENARIOS)

    scenarios = []
    for cid, items in by_category.items():
        # Easy first within each category; sorted() is stable so authored order is kept otherwise.
        scenarios.extend(sorted(items, key=lambda s: s["difficulty"]))

    seen = set()
    for s in scenarios:
        assert s["id"] not in seen, f"duplicate scenario id: {s['id']}"
        seen.add(s["id"])
        assert s["difficulty"] in (1, 2, 3), s["id"]
        assert 2 <= len(s["goals"]) <= 4 and all(s["goals"]), s["id"]
        assert s["opening"]["es"] and s["opening"]["en"], s["id"]
        assert "," in s["character"] or s["character"].startswith(("an ", "a ")), s["id"]
    return categories, scenarios

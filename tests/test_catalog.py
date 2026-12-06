import re

import prompts
from languages import LANGUAGES, LEVELS
from packs import load_catalog

CATEGORIES, SCENARIOS = load_catalog()


def test_catalog_is_large_and_consistent():
    assert len(SCENARIOS) >= 240
    assert len({s["id"] for s in SCENARIOS}) == len(SCENARIOS)
    category_ids = {c["id"] for c in CATEGORIES}
    for s in SCENARIOS:
        assert s["category"] in category_ids
        assert re.fullmatch(r"[a-z0-9_]{2,40}", s["id"])
        assert 2 <= len(s["goals"]) <= 4


def test_twenty_languages_each_with_valid_countries():
    assert len(LANGUAGES) == 20
    for code, lang in LANGUAGES.items():
        assert lang["code"] == code
        assert lang["script"] in {"latin", "other"} or lang["script"]
        assert lang["countries"], code
        ids = [c["id"] for c in lang["countries"]]
        assert len(ids) == len(set(ids))
        for c in lang["countries"]:
            assert re.fullmatch(r"[a-z]{2}(-[A-Z]{2})?", c["locale"]), c


def test_prompts_build_for_every_language_and_scenario_kind():
    scenario = SCENARIOS[0]
    for lang in LANGUAGES.values():
        for level in LEVELS.values():
            for sc, custom in ((scenario, ""), (None, "Buying a train ticket")):
                scene = prompts.Scene(sc, custom, lang, lang["countries"][0], level, "Ana")
                for build in (prompts.start_prompt, prompts.turn_prompt, prompts.hints_prompt, prompts.review_prompt):
                    text = build(scene)
                    assert lang["name"] in text and lang["countries"][0]["name"] in text
                    assert ("romanization" in text) == scene.romanized

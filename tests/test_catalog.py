"""Catalog integrity and API behaviour with a stubbed LLM. Run: python -m pytest tests"""
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

import server  # noqa: E402
from scenarios import CATEGORIES, COUNTRIES, LEVELS, SCENARIOS, build_roleplay_prompt  # noqa: E402

client = TestClient(server.app)


def test_catalog_is_large_and_well_formed():
    assert len(SCENARIOS) >= 200
    ids = [s["id"] for s in SCENARIOS]
    assert len(ids) == len(set(ids))
    category_ids = {c["id"] for c in CATEGORIES}
    for s in SCENARIOS:
        assert s["category"] in category_ids
        assert s["difficulty"] in (1, 2, 3)
        assert 2 <= len(s["goals"]) <= 4
        assert s["emoji"] and s["avatar"] and s["title"] and s["intro"]
        assert s["opening"]["es"] and s["opening"]["en"]


def test_every_category_has_scenarios_and_phrases():
    for c in CATEGORIES:
        assert len(c["phrases"]) >= 4
        assert sum(s["category"] == c["id"] for s in SCENARIOS) >= 10


def test_prompts_build_for_every_scenario():
    for s in SCENARIOS:
        prompt = build_roleplay_prompt(s, COUNTRIES["cr"], LEVELS["beginner"])
        assert s["character"] in prompt and s["goals"][0] in prompt


@pytest.fixture
def llm(monkeypatch):
    """Replace the LLM call; tests set llm.reply to what the model should return."""
    class Stub:
        reply = "{}"
        calls = []

    async def fake(messages, max_tokens=500):
        Stub.calls.append(messages)
        return Stub.reply

    Stub.calls = []
    monkeypatch.setattr(server, "query_llm", fake)
    return Stub


def test_scenarios_endpoint():
    data = client.get("/api/scenarios").json()
    assert len(data["scenarios"]) == len(SCENARIOS)
    assert {"id", "name", "emoji", "hue", "phrases"} <= set(data["categories"][0])


def test_chat_merges_goals_and_cleans_hints(llm):
    llm.reply = "```json\n" + json.dumps({
        "reply": "Claro.", "translation": "Sure.", "correction": "Better: x",
        "goals_done": [1, 99, True], "hints": [{"es": "Gracias.", "en": "Thanks."}, "junk"], "done": False,
    }) + "\n```"
    res = client.post("/api/chat", json={"scenario_id": "bakery", "text": "hola", "goals_done": [2]}).json()
    assert res["reply"] == "Claro."
    assert res["goals_done"] == [1, 2]
    assert res["hints"] == [{"es": "Gracias.", "en": "Thanks."}]


def test_chat_survives_plain_text_reply(llm):
    llm.reply = "Con gusto."
    res = client.post("/api/chat", json={"scenario_id": "bakery", "text": "hola"}).json()
    assert res["reply"] == "Con gusto."
    assert len(res["hints"]) == 3  # falls back to the category phrase sheet


def test_hints_endpoint_falls_back(llm):
    llm.reply = "not json"
    res = client.post("/api/hints", json={"scenario_id": "zipline"}).json()
    assert len(res["hints"]) == 3


def test_bad_requests(llm):
    assert client.post("/api/chat", json={"scenario_id": "nope", "text": "x"}).status_code == 404
    assert client.post("/api/chat", json={"scenario_id": "custom", "text": "x"}).status_code == 400
    assert client.post("/api/feedback", json={"scenario_id": "bakery"}).status_code == 400

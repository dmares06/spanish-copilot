import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))


@pytest.fixture
def api(monkeypatch):
    """A test client whose model calls are answered by `api.reply` (a dict or raw string)."""
    from fastapi.testclient import TestClient

    import llm
    import security
    import server

    client = TestClient(server.app)
    client.reply = {}
    client.calls = []

    async def fake_complete(system, messages, max_tokens=500):
        client.calls.append({"system": system, "messages": messages})
        return client.reply if isinstance(client.reply, str) else json.dumps(client.reply)

    monkeypatch.setattr(llm, "complete", fake_complete)
    monkeypatch.setattr(security, "limiter", security.Limiter())
    monkeypatch.setattr(server, "limiter", security.limiter)
    server._start_cache.clear()
    return client

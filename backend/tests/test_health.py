import asyncio

import httpx
from fastapi.testclient import TestClient

from app.scenarios import load_scenarios


def test_health():
    from app.main import app

    async def request():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://local") as client:
            return await client.get("/api/health")

    response = asyncio.run(request())
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_only_full_pitch_is_playable():
    from app.main import app

    client = TestClient(app)
    full, = client.get("/api/scenarios").json()
    assert full["id"] == "full-pitch-channel"
    for team in ("A", "B"):
        lineup = [player for player in full["players"] if player["team"] == team]
        assert len(lineup) == 11
        assert sum(player["role"] == "Keeper" for player in lineup) == 1
    small = next(scenario for scenario in load_scenarios() if scenario.id == "defensive-gap").model_dump(mode="json")
    for endpoint, payload in {
        "simulate": {"scenario": small},
        "compare": {"original": small, "edited": small},
        "optimize": {"scenario": full, "original": small},
        "strategy": {"scenario": small, "variants": [{"policy": "press"}]},
        "branches": {"original": small, "edited": small},
        "robust": {"scenario": small},
    }.items():
        response = client.post(f"/api/{endpoint}", json=payload)
        assert response.status_code == 422, endpoint
        assert "11 players per team" in response.json()["detail"], endpoint

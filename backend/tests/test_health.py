import asyncio

import httpx


def test_health():
    from app.main import app

    async def request():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://local") as client:
            return await client.get("/api/health")

    response = asyncio.run(request())
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

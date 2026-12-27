from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.factory import create_app

pytestmark = pytest.mark.anyio


async def test_health_and_ids(client):
    first = await client.get("/health", headers={"X-Request-ID": "untrusted"})
    second = await client.get("/ready")
    assert first.status_code == second.status_code == 200
    assert first.json() == {"status": "ok", "service": "inventrix-ai", "version": "0.1.0"}
    assert second.json() == {"status": "ready"}
    assert first.headers["cache-control"] == "no-store"
    assert UUID(first.headers["x-request-id"]) != UUID(second.headers["x-request-id"])


async def test_readiness_outside_lifespan(service):
    async with AsyncClient(transport=ASGITransport(app=service), base_url="http://test") as session:
        async with service.router.lifespan_context(service):
            assert (await session.get("/ready")).status_code == 200
        response = await session.get("/ready")
        assert response.status_code == 503
        assert response.json() == {"status": "not_ready"}
        assert (await session.get("/health")).status_code == 200


@pytest.mark.parametrize("environment,enabled,status", [
    ("development", True, 200),
    ("development", False, 404),
    ("production", True, 404),
])
async def test_documentation(environment, enabled, status):
    app = create_app(Settings(environment=environment, docs_enabled=enabled))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as session:
        assert (await session.get("/docs")).status_code == status
        schema = await session.get("/openapi.json")
        assert schema.status_code == status
        if status == 200:
            assert set(schema.json()["paths"]) == {"/health", "/ready", "/v1/access"}

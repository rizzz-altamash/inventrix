from hashlib import sha256
from unittest.mock import AsyncMock

import pytest
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from httpx import ASGITransport, AsyncClient

from app.agents.planner import Action
from app.agents.workflow import Agent
from app.core.config import Settings
from app.chat import create_chat
from evaluation.chat_service import read_sample
from evaluation.corpus import ADMIN, AS_OF, CATALOG, load_registry
from tests.test_access import bearer, key  # noqa: F401

pytestmark = pytest.mark.anyio


def signed(key, body, role="admin"):
    return {"Content-Type": "application/json", **bearer(
        key, typ="inventrix-gemini+jwt", scope="gemini:chat", role=role, action="POST /v1/chat",
        digest=sha256(body).hexdigest())}


@pytest.fixture
async def demo(key, monkeypatch):
    monkeypatch.setenv("INVENTRIX_AI_CHAT_MODE", "gemini")
    public = key.public_key().public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo)
    app = create_chat(Settings(environment="test", public_key=public.decode()))
    agent = Agent(lambda: ADMIN, AsyncMock(return_value=Action.STOCK), read_sample, CATALOG,
                  load_registry(), None, AS_OF)
    app.state.generator = AsyncMock()
    app.state.generator.compose.return_value = ("en", "SKU A has 5 units in stock.")
    app.state.agents = {"admin": agent, "staff": agent}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as session:
        yield session, agent


async def test_chat_token_and_projection(demo, key):
    api, agent = demo
    body = b'{"question":"Stock for SKU A?"}'
    headers = signed(key, body)
    res = await api.post("/v1/chat", headers=headers, content=body)
    assert res.status_code == 200 and res.headers["cache-control"] == "no-store"
    assert res.json()["products"][0]["currentStock"] == 5
    assert set(res.json()) == {"products", "sources", "text", "status", "retrieved"}
    assert (await api.post("/v1/chat", headers=headers, content=body)).status_code == 401
    assert (await api.post("/v1/chat", headers=signed(key, body), content=body + b" ")).status_code == 401
    assert (await api.post("/v1/chat", headers=bearer(key), content=body)).status_code == 401
    assert (await api.post("/v1/access", headers=signed(key, body))).status_code == 401
    agent.plan.assert_awaited_once()


@pytest.mark.parametrize("body", [b'{"question":"x","role":"admin"}', b'{}', b'x' * 4097])
async def test_invalid_body(demo, key, body):
    api, agent = demo
    assert (await api.post("/v1/chat", headers=signed(key, body), content=body)).status_code == 400
    agent.plan.assert_not_awaited()


async def test_sources_are_role_and_sku_scoped(demo, key):
    api, agent = demo
    chunk = next(c for c in agent.registry.eligible(ADMIN, sku="A", as_of=AS_OF).values()
                 if "Delivery takes" in c.text)
    for sku, role, expected in [("A", "admin", 200), ("A", "staff", 403), ("B", "admin", 404)]:
        body = ('{"chunk":"' + chunk.chunk_id + '","sku":"' + sku + '"}').encode()
        res = await api.post("/v1/chat", headers=signed(key, body, role), content=body)
        assert res.status_code == expected
        if expected == 200:
            assert res.json() == {"quote": chunk.text}
        else:
            assert "Delivery" not in res.text
    agent.plan.assert_not_awaited()


async def test_production_disabled():
    with pytest.raises(RuntimeError):
        create_chat(Settings(environment="production", public_key="disabled"))

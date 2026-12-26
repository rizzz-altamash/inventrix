import json
import subprocess
import sys
from hashlib import sha256
from unittest.mock import AsyncMock, Mock

import pytest
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from httpx import ASGITransport, AsyncClient

from app.chat import create_chat
from app.core.config import Settings
from app.tools import inventory
from tests.chat_fixtures import sample_cloud
from tests.test_access import bearer, key  # noqa: F401
from tests.test_inventory import STOCK, SUMMARY, issue


def settings(key):
    return Settings(environment="test", public_key=key.public_key().public_bytes(
        Encoding.PEM, PublicFormat.SubjectPublicKeyInfo).decode())


def test_worker_imports():
    probe = """import sys
import app.chat
import evaluation.chat_service
assert 'app.retrieval.gemini' not in sys.modules
"""
    subprocess.run([sys.executable, "-c", probe], check=True, timeout=60)


@pytest.mark.parametrize("mode", ["gemini", "inventory", "unknown", "demo"])
def test_no_accidental_activation(key, mode, monkeypatch):
    monkeypatch.setenv("INVENTRIX_AI_CHAT_MODE", mode)
    with pytest.raises(RuntimeError):
        create_chat(settings(key).model_copy(update={"environment": "production"}))
    with pytest.raises(RuntimeError):
        create_chat(Settings(environment="test", public_key=""))
    if mode not in ("gemini", "inventory"):
        with pytest.raises(RuntimeError):
            create_chat(settings(key))


@pytest.mark.anyio
async def test_gemini_chat(key, monkeypatch):
    monkeypatch.setenv("INVENTRIX_AI_CHAT_MODE", "gemini")
    app = create_chat(settings(key))
    with sample_cloud():
        async with app.router.lifespan_context(app), AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test") as session:
            def grant(body, role="admin"):
                return {"Content-Type": "application/json", **bearer(
                    key, typ="inventrix-gemini+jwt", scope="gemini:chat", role=role,
                    action="POST /v1/chat", digest=sha256(body).hexdigest())}

            body = b'{"question":"SKU A delivery kitne din mein hogi?"}'
            headers = grant(body)
            response = await session.post("/v1/chat", content=body, headers=headers)
            assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
            assert "10 calendar din" in response.json()["text"]
            assert response.json()["sources"][0]["page"] == 4
            for invalid in (headers, bearer(key, typ="inventrix-demo+jwt", scope="demo:chat",
                                           role="admin", action="POST /v1/chat", digest=sha256(body).hexdigest()),
                            grant(body + b" ")):
                assert (await session.post("/v1/chat", headers=invalid, content=body)).status_code == 401
            source = response.json()["sources"][0]
            lookup = json.dumps({"sku": "A", "chunk": source["chunk"]}).encode()
            for role, status in (("admin", 200), ("staff", 403)):
                result = await session.post("/v1/chat", content=lookup, headers=grant(lookup, role))
                assert result.status_code == status
            denied = await session.post("/v1/chat", content=body, headers=grant(body, "staff"))
            assert denied.json()["status"] == "denied" and not denied.json()["sources"]
            assert (await session.post("/v1/chat/inventory")).status_code == 404


@pytest.mark.anyio
async def test_inventory_worker(key, monkeypatch):
    monkeypatch.setenv("INVENTRIX_AI_CHAT_MODE", "inventory")
    monkeypatch.setenv("MONGODB_READONLY_URI", "mongodb://localhost/fixture")
    db = Mock(command=AsyncMock())
    client = Mock(get_default_database=Mock(return_value=db), close=AsyncMock())
    monkeypatch.setattr("app.chat.AsyncMongoClient", Mock(return_value=client))
    read = AsyncMock(return_value=[dict(sku="ABC", name="Example", currentStock=6, minimumStock=7)])
    monkeypatch.setattr(inventory, "_find", read)
    app = create_chat(settings(key))
    async with app.router.lifespan_context(app), AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test") as session:
        url = "/v1/chat/inventory"
        token = issue(key, STOCK, "staff")

        async def post(grant, body=b""):
            return await session.post(url, headers={"Authorization": "Bearer " + grant}, content=body)

        assert (await post(issue(key, SUMMARY, "staff"))).status_code == 403
        details = {"tool": "get_product_details", "sku": "ABC"}
        assert (await post(issue(key, details))).status_code == 403
        assert (await post(issue(key, STOCK), b"{}")).status_code == 400
        assert (await session.post("/v1/chat")).status_code == 404
        read.assert_not_called()
        response = await post(token)
        assert response.status_code == 200 and response.json()["products"][0]["currentStock"] == 6
        assert not response.json()["sources"] and response.headers["cache-control"] == "no-store"
        assert (await post(token)).status_code == 401
        assert read.await_count == 1
        read.return_value = [dict(currentStock=6, minimumStock=7)]
        assert "6 units" in (await post(issue(key, SUMMARY))).json()["text"]
        read.return_value = []
        assert (await post(issue(key, STOCK))).json()["status"] == "not_found"
    client.close.assert_awaited_once()

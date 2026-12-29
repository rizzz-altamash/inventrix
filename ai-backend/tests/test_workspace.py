import json
import time
from hashlib import sha256
from unittest.mock import AsyncMock, Mock, patch

import pytest
from bson import ObjectId
from pydantic import SecretStr
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from pymongo.errors import DuplicateKeyError
from qdrant_client import QdrantClient

from app import agreements
from app.core.config import Settings
from app.factory import create_app
from app.providers.contracts import GeminiSettings
from app.providers.gemini import GeminiPlanner
from app.providers.generation import GeminiGenerator
from app.retrieval.cloud import publish
from app.workspace import WorkspaceSettings, attach, consume
from scripts import agreements as publisher
from tests.build_supplier_pdfs import delivery, render
from tests.chat_fixtures import SampleEncoder, synthetic_request
from tests.test_access import bearer, key


def test_configuration():
    config = WorkspaceSettings(inventrix_ai_environment="production", inventrix_ai_enabled=True,
                               mongodb_readonly_uri="dummy", gemini_api_key="dummy",
                               inventrix_ai_public_key="dummy", inventrix_ai_data_approved=True)
    with pytest.raises(RuntimeError, match="security"):
        config.check()
    config = config.model_copy(update={"inventrix_ai_state_uri": config.mongodb_readonly_uri})
    with pytest.raises(RuntimeError, match="Separate security"):
        config.check()
    config.inventrix_ai_state_uri = SecretStr("isolated-state")
    config.check()
    config.inventrix_ai_documents_enabled = True
    with pytest.raises(RuntimeError, match="Qdrant"):
        config.check()
    config.mongodb_ingest_uri = config.mongodb_readonly_uri
    with pytest.raises(RuntimeError, match="ingestion"):
        config.check()


@pytest.mark.parametrize("field,value", [
    ("inventrix_ai_public_key", " "), ("gemini_api_key", SecretStr(" ")),
    ("inventrix_ai_data_approved", False), ("mongodb_readonly_uri", None),
    ("inventrix_ai_state_uri", None), ("qdrant_read_api_key", None),
    ("qdrant_url", ""), ("inventrix_ai_private_key", SecretStr("secret-fixture")),
    ("qdrant_ingest_api_key", SecretStr("secret-fixture")),
    ("qdrant_upload_api_key", SecretStr("reader")),
])
def test_production_credentials_fail_closed(field, value):
    config = WorkspaceSettings(inventrix_ai_environment="production", inventrix_ai_enabled=True,
                               inventrix_ai_data_approved=True, inventrix_ai_public_key="public",
                               inventrix_ai_state_uri="security", mongodb_readonly_uri="inventory",
                               gemini_api_key="fixture", inventrix_ai_documents_enabled=True,
                               qdrant_read_api_key="reader", qdrant_url="https://fixture.invalid",
                               qdrant_upload_api_key="upload")
    config.check()
    with pytest.raises(RuntimeError) as error:
        config.model_copy(update={field: value}).check()
    assert "secret-fixture" not in str(error.value)


@pytest.mark.anyio
async def test_shared_limits():
    store, claims = AsyncMock(), Mock(exp=time.time() + 5, sub="dummy", jti="once")
    store.find_one_and_update.return_value = {"count": 31}
    with pytest.raises(HTTPException) as exc:
        await consume(store, claims, stage="/v1/plan")
    assert exc.value.status_code == 429
    store.insert_one.side_effect = DuplicateKeyError("duplicate")
    with pytest.raises(HTTPException) as exc:
        await consume(store, claims)
    assert exc.value.status_code == 401


def sample_agreement():
    org, product, supplier, doc = (str(i) * 24 for i in (2, 4, 5, 6))
    raw = json.dumps(dict(organization_id=org, products=[dict(product_id=product, sku="ABC")],
        suppliers=[dict(supplier_id=supplier, name="Acme")],
        links=[dict(product_id=product, supplier_id=supplier, state="verified")],
        agreements=[dict(document_id=doc, version=1, supplier_id=supplier, products=[product],
                         state="published", effective_from="2020-01-01")]))
    files = [render("Acme", 1, "SKU ABC", [delivery(10)], workspace=True)]
    return org, product, raw, files


@pytest.mark.anyio
async def test_publisher_backfills_only_identical_enabled_snapshots(tmp_path, monkeypatch):
    org, _, raw, files = sample_agreement()
    bundle = agreements.build(org, raw, files)
    doc = bundle.catalog.agreements[0].document_id
    (tmp_path / "catalog.json").write_text(raw, encoding="utf8")
    (tmp_path / f"{doc}-v1.pdf").write_bytes(files[0])
    monkeypatch.setattr("sys.argv", ["agreements", str(tmp_path), "--publish-reviewed", bundle.revision])
    monkeypatch.setenv("INVENTRIX_AI_DATA_APPROVED", "true")
    for name in ("MONGODB_INGEST_URI", "QDRANT_URL", "QDRANT_INGEST_API_KEY", "GEMINI_API_KEY"):
        monkeypatch.setenv(name, "dummy")
    with (patch.object(publisher, "AsyncMongoClient") as client,
          patch.object(publisher, "verify_products"), patch.object(publisher, "cloud_client"),
          patch.object(publisher, "gemini_encoder"), patch.object(publisher, "publish") as push):
        connection = Mock()
        client.return_value.__aenter__.return_value = connection
        rows = connection.get_default_database.return_value.ai_agreements
        rows.find_one = AsyncMock(return_value=None)
        rows.insert_one = AsyncMock()
        await publisher.main()
        snapshot = rows.insert_one.await_args.args[0]
        assert snapshot["_id"] == ObjectId(org)
        rows.find_one.return_value = snapshot
        await publisher.main()
        rows.find_one.return_value = {**snapshot, "enabled": False}
        with pytest.raises(SystemExit, match="disabled"):
            await publisher.main()
        rows.insert_one.assert_awaited_once()
        assert push.call_count == 2 and push.call_args.kwargs["collection"] == agreements.WORKSPACE


@pytest.mark.anyio
async def test_workspace_evidence(key):
    org, product, raw, files = sample_agreement()
    bundle = agreements.build(org, raw, files)
    with pytest.raises(ValueError):
        agreements.build("7" * 24, raw, files)
    with pytest.raises(ValueError):
        agreements.build(org, raw.replace("verified", "pending"), files)

    pem = key.public_key().public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo).decode()
    app = create_app(Settings(environment="test", public_key=pem))
    attach(app, WorkspaceSettings(inventrix_ai_environment="test", inventrix_ai_public_key=pem,
           inventrix_ai_data_approved=True, mongodb_readonly_uri="dummy", gemini_api_key="dummy"))
    state = app.state
    state.inventory = Mock()
    state.security = None
    state.planner = GeminiPlanner(None, GeminiSettings(api_key="dummy"))
    state.generator = GeminiGenerator(state.planner)
    state.documents = False
    row = dict(enabled=True, catalog=raw, files=files, revision=bundle.revision)
    state.inventory.ai_agreements.find_one = AsyncMock(return_value=row)
    state.inventory.products.find.return_value.to_list = AsyncMock(
        return_value=[{"_id": ObjectId(product), "sku": "ABC"}])
    state.encoder = SampleEncoder()
    state.cloud = QdrantClient(":memory:")
    state.cloud.create_payload_index = Mock()
    publish(state.cloud, bundle.registry, bundle.scope, state.encoder, collection=bundle.collection)

    # Same SKU, supplier and document identifiers, different organization and terms.
    other_org = "7" * 24
    other = agreements.build(other_org, raw.replace(org, other_org),
                             [render("Acme", 1, "SKU ABC", [delivery(15)], workspace=True)])
    assert publish(state.cloud, other.registry, other.scope, state.encoder, collection=other.collection)
    assert publish(state.cloud, bundle.registry, bundle.scope, state.encoder, collection=bundle.collection) == 0

    async def post(data, role="admin", path="/v1/assistant", expected=200):
        body = json.dumps(data).encode()
        headers = bearer(key, typ="inventrix-workspace+jwt", role=role, action="POST " + path,
                         scope="workspace:chat", digest=sha256(body).hexdigest())
        headers["Content-Type"] = "application/json"
        response = await client.post(path, content=body, headers=headers)
        assert response.status_code == expected, response.text
        return response.json()

    stock = dict(sku="ABC", name="Sample", currentStock=4, minimumStock=5)
    try:
        with patch.object(GeminiPlanner, "request", synthetic_request), \
                patch("app.tools.inventory._find", return_value=[stock]) as find:
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                bad = bearer(key, typ="inventrix-workspace+jwt", role="admin", action="POST /v1/plan",
                             scope="workspace:chat", digest="0" * 64)
                response = await client.post("/v1/plan", json={"question": "Stock for SKU ABC"}, headers=bad)
                assert response.status_code == 401
                item = dict(question="SKU ABC delivery time?", action="delivery", grant=None)
                assert (await post(item))["status"] == "insufficient"
                state.documents = True
                result = await post(item)
                assert result["status"] == "ok" and "10 calendar days" in result["text"]
                assert "Delivery takes 10" in result["sources"][0]["quote"]
                source = dict(sku="ABC", chunk=result["sources"][0]["chunk"])
                assert "Delivery takes 10" in (await post(source))["quote"]
                await post(source, "staff", expected=403)
                await post(item, "staff", expected=403)
                question = "Which low-stock products have suppliers whose delivery time exceeds seven days?"
                plan = await post(dict(question=question), path="/v1/plan")
                assert plan["action"] == "hybrid" and plan["call"]["limit"] == 20
                def grant(**extra):
                    return bearer(key, typ="inventrix-tool+jwt", role="admin", scope="inventory:read",
                                  call=plan["call"], exp=int(time.time()) + 5, omit="action",
                                  **extra)["Authorization"][7:]
                query = dict(question=question, action="hybrid", grant=grant(sub="9" * 24))
                await post(query, expected=403)
                find.assert_not_called()
                query["grant"] = grant()
                response = await post(query)
                assert response["sources"][0]["comparison"] == "over"
                assert response["products"] == [stock]
                await post(query, expected=401)
                row["revision"] = "0" * 64
                await post(source, expected=403)
                row["enabled"] = False
                await post(source, expected=404)
    finally:
        state.cloud.close()


@pytest.mark.anyio
async def test_provider_admission_survives_thread_handoff():
    import asyncio
    from app.providers.contracts import RateLimited
    from app.providers.quota import quota_scope
    from app.retrieval.gemini import GeminiEncoder

    store = Mock()
    api = Mock()
    planner = GeminiPlanner(api, GeminiSettings(api_key="dummy"))
    encoder = GeminiEncoder(api)
    with patch("app.providers.quota.reserve", new_callable=AsyncMock,
               side_effect=RateLimited("rate_limited")) as reserve:
        with quota_scope(store, True):
            with pytest.raises(RateLimited):
                await planner("Stock for SKU SCN-10")
            reserve.assert_awaited_once_with(store, "generation", True,
                                            planner.budget.minute, planner.budget.day)
            with pytest.raises(RateLimited):
                await asyncio.to_thread(encoder.encode, ["SKU SCN-10 delivery time?"])
            reserve.assert_awaited_with(store, "embedding", True, 80, 900, 1)
    api.generate_content.assert_not_called()
    api.embed_content.assert_not_called()

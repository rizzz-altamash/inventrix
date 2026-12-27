import json
import time
from hashlib import sha256
from unittest.mock import AsyncMock, Mock, patch

import pytest
from bson import ObjectId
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
from app.retrieval.cloud import create_snapshot
from app.workspace import WorkspaceSettings, attach, consume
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
    config.check()
    config.inventrix_ai_documents_enabled = True
    with pytest.raises(RuntimeError, match="Qdrant"):
        config.check()
    config.mongodb_ingest_uri = config.mongodb_readonly_uri
    with pytest.raises(RuntimeError, match="ingestion"):
        config.check()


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


@pytest.mark.anyio
async def test_workspace_evidence(key):
    org, product, supplier, doc = (str(i) * 24 for i in (2, 4, 5, 6))
    raw = json.dumps(dict(organization_id=org, products=[dict(product_id=product, sku="ABC")],
        suppliers=[dict(supplier_id=supplier, name="Acme")],
        links=[dict(product_id=product, supplier_id=supplier, state="verified")],
        agreements=[dict(document_id=doc, version=1, supplier_id=supplier, products=[product],
                         state="published", effective_from="2020-01-01")]))
    files = [render("Acme", 1, "SKU ABC", [delivery(10)], workspace=True)]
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
    create_snapshot(state.cloud, bundle.registry, bundle.scope, state.encoder, collection=bundle.collection)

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

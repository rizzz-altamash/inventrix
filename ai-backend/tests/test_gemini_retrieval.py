import json
from unittest.mock import Mock

import httpx
import numpy as np
import pytest
from google.genai import types
from qdrant_client import QdrantClient, models

from app.retrieval.cloud import COLLECTION, FILTER_FIELDS, CloudIndex, cloud_client, create_snapshot
from app.retrieval.gemini import GeminiEncoder, gemini_encoder
from app.retrieval.search import Query, RetrievalError
from evaluation.corpus import ADMIN, AS_OF, FILES, load_registry


def test_embedding_provider_limit_is_not_a_retrieval_miss():
    from app.providers.contracts import RateLimited
    from google.genai.errors import APIError
    api = Mock()
    api.embed_content.side_effect = APIError(429, {"error": {"message": "private"}})
    encoder = GeminiEncoder(api)
    with pytest.raises(RateLimited, match="^rate_limited$"):
        encoder.encode_documents(["A", "B"])
    assert encoder.requests == 1 and encoder.inputs == 2
from evaluation.gemini_retrieval import evaluate, main


@pytest.fixture
def sdk(monkeypatch):
    calls = []

    def send(self, request, **kwargs):
        assert request.url.path == "/v1beta/models/gemini-embedding-2:batchEmbedContents"
        assert request.headers["x-goog-api-key"] == "dummy"
        assert request.extensions["timeout"]["read"] == 20
        rows = json.loads(request.content)["requests"]
        calls.append(rows)
        embeddings = []
        for row in rows:
            assert row["outputDimensionality"] == 768
            assert "taskType" not in row
            text = row["content"]["parts"][0]["text"]
            vector = [0.0] * 768
            vector[sum(map(ord, text)) % 768] = 2.0
            embeddings.append({"values": vector})
        return httpx.Response(200, request=request, json={"embeddings": embeddings})

    monkeypatch.setattr(httpx.Client, "send", send)
    with gemini_encoder("dummy") as encoder:
        yield encoder, calls


def test_sdk_serialization(sdk):
    encoder, calls = sdk
    vectors = encoder.encode_documents(["one", "two"])
    encoder.encode(["one"])
    assert vectors.shape == (2, 768)
    assert np.allclose(np.linalg.norm(vectors, axis=1), 1)
    assert not np.array_equal(*vectors)
    assert [r["content"]["parts"][0]["text"] for batch in calls for r in batch] == [
        "title: none | text: one", "title: none | text: two", "task: search result | query: one"]


@pytest.mark.parametrize("values", [[], [1], [0]*768, [float("nan")]*768, [float("inf")]*768])
def test_bad_embeddings(values):
    api = Mock()
    api.embed_content.return_value = types.EmbedContentResponse(embeddings=[{"values": values}])
    with pytest.raises(RetrievalError):
        GeminiEncoder(api).encode(["test"])


def test_invalid_batches_and_redaction():
    api = Mock()
    encoder = GeminiEncoder(api)
    for batch in ([], [" "], ["x"] * 17, ["x" * 501]):
        with pytest.raises(RetrievalError):
            encoder.encode(batch)
    api.embed_content.assert_not_called()
    api.embed_content.side_effect = RuntimeError("private")
    with pytest.raises(RetrievalError, match="^Invalid or unavailable embedding response$"):
        encoder.encode(["test"])


@pytest.fixture
def database(monkeypatch):
    client = QdrantClient(":memory:")
    # Qdrant local mode does not implement payload indexing.
    monkeypatch.setattr(client, "create_payload_index", Mock())
    try:
        yield client
    finally:
        client.close()


def test_ingest_read_and_replay(database, sdk):
    encoder, calls = sdk
    registry = load_registry()
    assert create_snapshot(database, registry, ADMIN, encoder) == 17
    assert [c.args[1] for c in database.create_payload_index.call_args_list] == list(FILTER_FIELDS)
    with pytest.raises(RetrievalError, match="already exists"):
        create_snapshot(database, registry, ADMIN, encoder)
    assert [len(batch) for batch in calls] == [16, 1]
    index = CloudIndex(database, registry, ADMIN, encoder)
    with pytest.raises(RetrievalError):
        index.rebuild(ADMIN)
    restricted = ADMIN.model_copy(update={"document_ids": frozenset([FILES["cedar-v1"].document_id])})
    assert index.search(restricted, Query(sku="A", text="delivery", as_of=AS_OF), threshold=-1) == ()
    assert len(calls) == 2
    index.close()
    report = evaluate(registry, encoder, database)
    assert report["threshold_replay_verified"] == 22
    assert report["development"]["raw"]["answerable"] == 8
    assert report["held_out"]["raw"]["unanswerable"] == 4
    assert [len(batch) for batch in calls] == [16, 1, 12, 10]
    row = database.scroll(COLLECTION, limit=1)[0][0]
    assert "text" not in row.payload
    database.set_payload(COLLECTION, payload={"page": 99}, points=[row.id])
    with pytest.raises(RetrievalError, match="mismatched"):
        CloudIndex(database, registry, ADMIN, encoder)


def test_local_replay(sdk):
    encoder, _ = sdk
    report = evaluate(load_registry(), encoder)
    assert report["index"] == "local-memory"
    assert report["points"] == 17 and report["threshold_replay_verified"] == 22


def test_incomplete_collection(database, sdk):
    encoder, calls = sdk
    database.create_collection(COLLECTION, vectors_config=models.VectorParams(
        size=768, distance=models.Distance.COSINE))
    with pytest.raises(RetrievalError, match="Incomplete"):
        CloudIndex(database, load_registry(), ADMIN, encoder)
    assert not calls


def test_failed_batch_never_creates_collection(database):
    api = Mock()
    api.embed_content.return_value = types.EmbedContentResponse(embeddings=[{"values": [1]*768}])
    with pytest.raises(RetrievalError):
        create_snapshot(database, load_registry(), ADMIN, GeminiEncoder(api))
    assert not database.collection_exists(COLLECTION)


def test_truncation_rejected():
    api = Mock()
    api.embed_content.return_value = types.EmbedContentResponse(
        truncated=True, embeddings=[{"values": [1]*768}])
    with pytest.raises(RetrievalError):
        GeminiEncoder(api).encode_documents(["sample"])


@pytest.mark.parametrize("url", ["http://demo.cloud.qdrant.io", "https://user@demo.cloud.qdrant.io",
                                 "https://demo.cloud.qdrant.io.evil.test", "https://demo.cloud.qdrant.io/ui"])
def test_invalid_endpoint(url):
    with pytest.raises(ValueError):
        with cloud_client(url, "dummy"):
            pytest.fail()


def test_cloud_transport(monkeypatch):
    def send(self, request, **kwargs):
        assert request.headers["api-key"] == "reader"
        assert str(request.url) == f"https://demo.cloud.qdrant.io:6333/collections/{COLLECTION}/exists"
        return httpx.Response(200, request=request, json={
            "result": {"exists": True}, "status": "ok", "time": 0})

    monkeypatch.setattr(httpx.Client, "send", send)
    with cloud_client("https://demo.cloud.qdrant.io", "reader") as client:
        assert client.collection_exists(COLLECTION)


def test_reader_refuses_ingest_credentials(monkeypatch):
    monkeypatch.setattr("sys.argv", ["runner", "evaluate"])
    for name in ("QDRANT_INGEST_API_KEY", "QDRANT_READ_API_KEY", "QDRANT_URL"):
        monkeypatch.setenv(name, "dummy")
    with pytest.raises(SystemExit, match="Remove ingestion"):
        main()

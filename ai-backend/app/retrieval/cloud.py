"""Create-only ingestion and read-only access for a versioned collection."""

import re
from contextlib import contextmanager

from qdrant_client import QdrantClient, models

from .gemini import GeminiEncoder
from .search import MAX_POINTS, DenseIndex, RetrievalError, _payload, _point_id

COLLECTION = "inventrix_synthetic_ge2_768_v1"
FILTER_FIELDS = ("organization", "access", "model", "supplier")


@contextmanager
def cloud_client(url, key):
    if not re.fullmatch(r"https://(?:[a-z0-9-]+\.)+cloud\.qdrant\.io(?::6333)?/?", url):
        raise ValueError("Invalid Qdrant Cloud REST endpoint")
    client = QdrantClient(url=url.rstrip("/"), api_key=key, timeout=15, trust_env=False,
                          prefer_grpc=False, check_compatibility=False)
    try:
        yield client
    finally:
        client.close()


def _snapshot(registry, scope):
    chunks = registry.indexable(scope)
    if not 1 <= len(chunks) <= MAX_POINTS or len({_point_id(c) for c in chunks}) != len(chunks):
        raise RetrievalError("Invalid ingestion snapshot")
    return chunks


def _verify(client, chunks, collection):
    params = client.get_collection(collection).config.params.vectors
    if (not isinstance(params, models.VectorParams) or params.size != GeminiEncoder.dimension
            or params.distance != models.Distance.COSINE):
        raise RetrievalError("Unexpected vector configuration")
    expected = {_point_id(c): _payload(c, GeminiEncoder.model_id) for c in chunks}
    if client.count(collection, exact=True).count != len(expected):
        raise RetrievalError("Incomplete collection")
    rows = client.retrieve(collection, ids=list(expected), with_payload=True, with_vectors=False)
    if len(rows) != len(expected) or {row.id: row.payload for row in rows} != expected:
        raise RetrievalError("Stale or mismatched evidence")
    return set(expected)


def create_snapshot(client, registry, scope, encoder, *, collection=COLLECTION):
    """Requires a dedicated ingest client. Never reuse or delete a collection."""
    if client.collection_exists(collection):
        raise RetrievalError("Collection already exists")
    chunks = _snapshot(registry, scope)
    batches = list(DenseIndex(registry, encoder)._batches(chunks))
    if not client.create_collection(collection, vectors_config=models.VectorParams(
            size=GeminiEncoder.dimension, distance=models.Distance.COSINE)):
        raise RetrievalError("Collection creation failed")
    for field in FILTER_FIELDS:
        client.create_payload_index(collection, field, field_schema=models.PayloadSchemaType.KEYWORD,
                                    wait=True)
    for points in batches:
        client.upsert(collection, points=points, wait=True)
    return len(_verify(client, chunks, collection))


class CloudIndex(DenseIndex):
    """Use only with a read-only database key. The caller owns the client."""

    def __init__(self, client, registry, scope, encoder, *, collection=COLLECTION):
        super().__init__(registry, encoder)
        self._collection = collection
        self._ids = _verify(client, _snapshot(registry, scope), collection)
        self._client = client

    def rebuild(self, scope):
        raise RetrievalError("Reader cannot rebuild a collection")

    def close(self):
        with self._lock:
            self._ids.clear()
            self._client = None

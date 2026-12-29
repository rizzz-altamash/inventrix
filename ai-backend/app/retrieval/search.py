"""Bounded cosine search. Qdrant stores IDs and metadata, never text."""

from dataclasses import dataclass
from datetime import date
from math import isfinite
from threading import RLock
from typing import Protocol
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from pydantic import Field
from qdrant_client import QdrantClient, models

from ..ingestion.registry import Chunk, Registry
from ..providers.contracts import RateLimited
from ..security.access import ObjectId
from ..suppliers.resolution import FixtureScope
from ..tools.contracts import Sku, StrictModel

COLLECTION = "supplier_documents_v1"
MAX_POINTS = 512


class Encoder(Protocol):
    model_id: str
    dimension: int

    def encode(self, texts: list[str]) -> np.ndarray: ...


class Query(StrictModel):
    text: str = Field(min_length=1, max_length=500, pattern=r"\S")
    sku: Sku
    as_of: date
    supplier_id: ObjectId | None = None
    k: int = Field(default=5, ge=1, le=5)


@dataclass(frozen=True, repr=False)
class Hit:
    score: float
    evidence: Chunk


class RetrievalError(RuntimeError):
    """An unavailable or inconsistent index must not be treated as an empty search."""


def _point_id(chunk: Chunk) -> str:
    return str(uuid5(NAMESPACE_URL, "inventrix:chunk:" + chunk.chunk_id))


def _payload(chunk: Chunk, model: str) -> dict:
    return {
        "organization": chunk.organization_id, "supplier": chunk.document.supplier_id,
        "document": chunk.document.document_id, "version": chunk.document.version,
        "page": chunk.page, "chunk": chunk.chunk_id, "model": model, "access": chunk.access,
    }


def _match(key, value):
    return models.FieldCondition(key=key, match=models.MatchValue(value=value))


class DenseIndex:
    """One synthetic registry per instance. Rebuild with a separate ingestion scope."""

    def __init__(self, registry: Registry, encoder: Encoder):
        self._registry = registry
        self._encoder = encoder
        self._model = encoder.model_id
        self._dimension = encoder.dimension
        self._collection = COLLECTION
        self._client = None
        self._ids = set()
        self._lock = RLock()

    def close(self):
        with self._lock:
            if self._client is not None:
                self._client.close()
                self._client = None
            self._ids.clear()

    def _vectors(self, texts, *, documents=False):
        if (self._encoder.model_id, self._encoder.dimension) != (self._model, self._dimension):
            raise RetrievalError("Embedding configuration changed")
        encode = self._encoder.encode
        if documents:
            encode = getattr(self._encoder, "encode_documents", encode)
        values = np.asarray(encode(texts), dtype=np.float32)
        if (values.shape != (len(texts), self._dimension) or not np.isfinite(values).all()
                or not np.allclose(np.linalg.norm(values, axis=1), 1, atol=1e-4)):
            raise RetrievalError("Invalid embedding batch")
        return values.tolist()

    def payload(self, chunk):
        return _payload(chunk, self._model)

    def document_filters(self, allowed):
        return []

    def _batches(self, chunks):
        for start in range(0, len(chunks), 16):
            batch = chunks[start:start + 16]
            vectors = self._vectors([chunk.text for chunk in batch], documents=True)
            yield [
                models.PointStruct(id=_point_id(chunk), vector=vector,
                                   payload=self.payload(chunk))
                for chunk, vector in zip(batch, vectors, strict=True)
            ]

    def rebuild(self, scope: FixtureScope) -> int:
        chunks = self._registry.indexable(scope)
        if len(chunks) > MAX_POINTS:
            raise RetrievalError("Fixture capacity exceeded")
        staged = QdrantClient(":memory:")
        try:
            staged.create_collection(COLLECTION, vectors_config=models.VectorParams(
                size=self._dimension, distance=models.Distance.COSINE,
            ))
            ids = set()
            for points in self._batches(chunks):
                staged.upsert(COLLECTION, points=points, wait=True)
                ids.update(point.id for point in points)
            if len(ids) != len(chunks) or staged.count(COLLECTION, exact=True).count != len(ids):
                raise RetrievalError("Incomplete vector batch")
        except RetrievalError:
            staged.close()
            raise
        except Exception:
            staged.close()
            raise RetrievalError("Vector rebuild failed") from None
        with self._lock:
            self.close()
            self._client, self._ids = staged, ids
        return len(ids)

    def _allowed(self, scope, query):
        rows = self._registry.eligible(scope, sku=query.sku, as_of=query.as_of)
        return {_point_id(row): row for row in rows.values()
                if query.supplier_id is None or row.document.supplier_id == query.supplier_id}

    def search(self, scope: FixtureScope, query: Query, *, threshold: float) -> tuple[Hit, ...]:
        return self.search_many(scope, [query], threshold=threshold)[0]

    def search_many(self, scope, queries, *, threshold):
        """Use one embedding for equivalent searches with distinct authorization filters."""
        if (not isfinite(threshold) or not -1 <= threshold <= 1 or not 1 <= len(queries) <= 8
                or len({q.text for q in queries}) != 1):
            raise ValueError("Invalid search batch")
        with self._lock:
            planned = []
            for i, query in enumerate(queries):
                allowed = self._allowed(scope, query)
                if not allowed:
                    continue
                if self._client is None or not self._ids.issuperset(allowed):
                    raise RetrievalError("Index unavailable or incomplete")
                filters = models.Filter(must=[
                    _match("organization", scope.organization_id), _match("access", "admin"),
                    _match("model", self._model),
                    models.FieldCondition(key="supplier", match=models.MatchAny(
                        any=sorted({row.document.supplier_id for row in allowed.values()}))),
                    *self.document_filters(allowed),
                    models.HasIdCondition(has_id=list(allowed)),
                ])
                planned.append((i, allowed, filters))
            results = [()] * len(queries)
            if not planned:
                return results
            try:
                vector = self._vectors([queries[0].text])[0]
                if len(planned) == 1:
                    i, _, filters = planned[0]
                    batches = [self._client.query_points(
                        self._collection, query=vector, query_filter=filters,
                        limit=queries[i].k, score_threshold=threshold, with_payload=True, with_vectors=False)]
                else:
                    batches = self._client.query_batch_points(self._collection, requests=[
                        models.QueryRequest(query=vector, filter=filters, limit=queries[i].k,
                                            score_threshold=threshold, with_payload=True, with_vector=False)
                        for i, _, filters in planned])
            except (RetrievalError, RateLimited):
                raise
            except Exception:
                raise RetrievalError("Vector search failed") from None
            if len(batches) != len(planned):
                raise RetrievalError("Incomplete batch")
            for (i, allowed, _), batch in zip(planned, batches, strict=True):
                current = self._allowed(scope, queries[i])
                hits = []
                for point in batch.points:
                    chunk = current.get(point.id)
                    if (chunk is None or chunk != allowed.get(point.id)
                            or point.payload != self.payload(chunk)
                            or not isfinite(point.score) or point.score < threshold):
                        raise RetrievalError("Evidence changed or failed validation")
                    hits.append(Hit(score=float(point.score), evidence=chunk))
                results[i] = tuple(hits)
            return results

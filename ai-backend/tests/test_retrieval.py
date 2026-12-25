from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pytest
from pydantic import ValidationError

from app.retrieval.search import COLLECTION, DenseIndex, Query, RetrievalError
from app.retrieval.embeddings import verify_files
from evaluation.benchmark import calibrate, metrics
from evaluation.corpus import ADMIN, AS_OF, FILES, label, load_registry


class Encoder:
    model_id = "fixture-v1"
    dimension = 2

    def encode(self, texts):
        return np.array([[1, 0] if "delivery" in text.lower() else [0, 1] for text in texts])


@pytest.fixture(scope="module")
def registry():
    return load_registry()


@pytest.fixture
def index(registry):
    instance = DenseIndex(registry, Encoder())
    assert instance.rebuild(ADMIN) == 17
    yield instance
    instance.close()


def query(sku="A", day=AS_OF, **options):
    return Query(text="Delivery", as_of=day, sku=sku, **options)


@pytest.mark.parametrize("options", [{"k": 0}, {"k": 6}, {"k": True}, {"organization": "x"},
                                      {"text": " "}, {"text": "x" * 501}, {"supplier_id": "bad"}])
def test_strict_requests(options):
    with pytest.raises(ValidationError):
        Query.model_validate(dict({"sku": "A", "text": "test", "as_of": AS_OF}, **options))


@pytest.mark.parametrize("change", [{"organization_id": "f" * 24}, {"role": "staff"}])
def test_denied_before_vector_operations(index, change, monkeypatch):
    monkeypatch.setattr(index._encoder, "encode", lambda _: pytest.fail("unexpected embedding"))
    scope = ADMIN.model_copy(update=change)
    with pytest.raises(PermissionError):
        index.search(scope, query(), threshold=0)
    with pytest.raises(PermissionError):
        index.rebuild(scope)


def test_missing_scope_links_or_supplier_skip_embedding(index, monkeypatch):
    monkeypatch.setattr(index._encoder, "encode", lambda _: pytest.fail("unexpected embedding"))
    denied = ADMIN.model_copy(update={"document_ids": frozenset()})
    assert index.search(denied, query(), threshold=0) == ()
    for case in (query("D"), query("E"), query(supplier_id="f" * 24)):
        assert index.search(ADMIN, case, threshold=0) == ()


def test_authorized_ids_and_version_filter_reach_qdrant(index, monkeypatch):
    search = index._client.query_points
    filters = []

    def spy(*args, **kwargs):
        filters.append(kwargs["query_filter"])
        return search(*args, **kwargs)

    monkeypatch.setattr(index._client, "query_points", spy)
    for day, expected in [(date(2025, 12, 31), "northstar-v1:4"), (AS_OF, "northstar-v2:4")]:
        hits = index.search(ADMIN, query(day=day), threshold=0.5)
        assert [label(hit.evidence) for hit in hits] == [expected]
    assert {f.key for f in filters[0].must[:-1]} == {"organization", "supplier", "model", "access"}
    assert len(filters[0].must[-1].has_id) == 4
    assert set(filters[0].must[-1].has_id).isdisjoint(filters[1].must[-1].has_id)


def test_restricted_catalog_and_partial_ingestion(index):
    scoped = ADMIN.model_copy(update={"document_ids": frozenset([FILES["riverbend-v1"].document_id])})
    assert len(index.search(scoped, query("B"), threshold=-1)) == 2
    assert index.rebuild(scoped) == 2
    with pytest.raises(RetrievalError):
        index.search(ADMIN, query("B"), threshold=-1)


@pytest.mark.parametrize("bad", [[0, 0], [1], [float("nan"), 0], [float("inf"), 0], [3, 2]])
def test_bad_vectors_do_not_replace_index(index, monkeypatch, bad):
    with monkeypatch.context() as patch:
        patch.setattr(index._encoder, "encode", lambda texts: [bad] * len(texts))
        with pytest.raises(RetrievalError):
            index.rebuild(ADMIN)
    assert index.search(ADMIN, query(), threshold=0.5)


def test_tampered_citation_is_rejected(index, monkeypatch):
    search = index._client.query_points

    def wrong_page(*args, **kwargs):
        result = search(*args, **kwargs)
        result.points[0].payload["page"] = 99
        return result

    monkeypatch.setattr(index._client, "query_points", wrong_page)
    with pytest.raises(RetrievalError):
        index.search(ADMIN, query(), threshold=0.5)


def test_version_deletion_before_rebuild():
    store = load_registry()
    index = DenseIndex(store, Encoder())
    try:
        assert index.rebuild(ADMIN) == index.rebuild(ADMIN) == 17
        store.delete(ADMIN, FILES["northstar-v2"])
        assert index.search(ADMIN, query(), threshold=-1) == ()
        assert index.rebuild(ADMIN) == 13
        assert index._client.count(COLLECTION).count == 13
    finally:
        index.close()


def test_unavailable_dependency_and_model_drift(index, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(index._encoder, "model_id", "changed")
        with pytest.raises(RetrievalError):
            index.search(ADMIN, query(), threshold=0.5)
    index.close()
    with pytest.raises(RetrievalError):
        index.search(ADMIN, query(), threshold=-1)


def test_scoring_and_threshold_calibration():
    rows = [
        {"expected": ["a", "b"], "hits": [("x", 0.8), ("a", 0.7), ("a", 0.65)]},
        {"expected": [], "hits": [("y", 0.2)]},
    ]
    cutoff = calibrate(rows)
    assert cutoff == 0.7
    result = metrics(rows, cutoff)
    assert result["recall_at_5"] == result["mrr_at_5"] == 0.5
    assert result["precision_at_5"] == 0.2 and result["correct_abstentions"] == 1


def test_wrong_local_model_rejected_before_loading():
    with TemporaryDirectory() as tmp:
        (Path(tmp) / "model.onnx").write_bytes(b"wrong")
        with pytest.raises(ValueError, match="checksum"):
            verify_files(Path(tmp))


def test_stale_evidence_during_search_is_withheld(index, monkeypatch):
    permitted = index._allowed(ADMIN, query())
    decisions = iter((permitted, {}))
    monkeypatch.setattr(index, "_allowed", lambda *_: next(decisions))
    with pytest.raises(RetrievalError):
        index.search(ADMIN, query(), threshold=0.5)


def test_query_error_does_not_leak_input(index, monkeypatch):
    def fail(*args, **kwargs):
        raise RuntimeError("sensitive-fixture")

    monkeypatch.setattr(index._client, "query_points", fail)
    with pytest.raises(RetrievalError, match="^Vector search failed$"):
        index.search(ADMIN, query(), threshold=0.5)

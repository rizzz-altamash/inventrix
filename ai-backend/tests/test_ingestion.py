import subprocess
from datetime import date
from hashlib import sha256
from io import BytesIO
from pathlib import Path

import pytest
from pypdf import PdfWriter

from app.ingestion import extraction, registry
from app.ingestion.extraction import CHUNK_CHARS, IngestionError, read_pages, sections
from app.ingestion.pdf_worker import MAX_BYTES, MAX_PAGES
from app.ingestion.registry import Registry
from app.suppliers.contracts import Catalog
from app.suppliers.resolution import FixtureScope, Reference

ROOT = Path(__file__).parent / "fixtures"
CATALOG = Catalog.model_validate_json((ROOT / "supplier_catalog.json").read_bytes())
SCOPE = FixtureScope(
    organization_id=CATALOG.organization_id, role="admin",
    document_ids=frozenset(d.document_id for d in (*CATALOG.agreements, *CATALOG.product_catalogs)),
)
TODAY = date(2026, 12, 25)
FILES = {
    "northstar-v1": (CATALOG.agreements[0], "A", 4, "6"),
    "northstar-v2": (CATALOG.agreements[1], "A", 4, "10"),
    "riverbend-v1": (CATALOG.agreements[2], "B", 2, "7"),
    "cedar-v1": (CATALOG.agreements[3], "C", 6, "5-10"),
    "riverbend-catalog-v1": (CATALOG.product_catalogs[0], "B", 1, None),
}


def pdf(name):
    return (ROOT / "pdfs" / f"{name}.pdf").read_bytes()


def reference(name):
    doc = FILES[name][0]
    return Reference(document_id=doc.document_id, version=doc.version)


A = reference("northstar-v2")
B = reference("riverbend-v1")
DATA = pdf("northstar-v2")


@pytest.mark.parametrize("name", FILES)
def test_real_pdf_evidence(name):
    store = Registry(CATALOG)
    doc, sku, count, days = FILES[name]
    ref = reference(name)
    data = pdf(name)
    assert store.ingest(SCOPE, ref, data) == "indexed"
    chunks = store.evidence(SCOPE, ref, sku=sku, as_of=doc.effective_from)
    assert [c.page for c in chunks] == list(range(1, count + 1))
    assert len({c.chunk_id for c in chunks}) == count
    for index, chunk in enumerate(chunks):
        assert chunk.organization_id == SCOPE.organization_id and chunk.document == doc
        assert chunk.index == index and chunk.content_hash == sha256(data).hexdigest()
        assert chunk.text.startswith(chunk.section) and len(chunk.text) <= CHUNK_CHARS
    if days:
        assert f"Delivery takes {days} calendar days" in chunks[-1].text
        assert "excludes custom orders" in chunks[-1].text
    else:
        rows = [[s.strip() for s in line.split("|")] for line in chunks[0].text.splitlines() if "|" in line]
        assert rows == [
            ["SKU", "Component", "Units per carton", "Unit"],
            ["B", "Terminal block", "24", "pieces"], ["F", "Cable gland", "12", "pieces"],
        ]
        assert store.evidence(SCOPE, ref, sku="F", as_of=TODAY) == chunks
        assert store.evidence(SCOPE, ref, sku="A", as_of=TODAY) == ()


def test_version_transition_and_product_scope():
    store = Registry(CATALOG)
    old = reference("northstar-v1")
    store.ingest(SCOPE, old, pdf("northstar-v1"))
    store.ingest(SCOPE, A, DATA)
    assert not store.evidence(SCOPE, old, sku="A", as_of=TODAY)
    assert not store.evidence(SCOPE, A, sku="A", as_of=date(2025, 12, 31))
    assert not store.evidence(SCOPE, A, sku="F", as_of=TODAY)
    assert store.evidence(SCOPE, A, sku="A", as_of=date(2026, 1, 1))


def test_conflict_blocks_evidence_until_conflicting_version_is_removed():
    old, *others = CATALOG.agreements
    overlapping = old.model_copy(update={"expires_before": None})
    store = Registry(CATALOG.model_copy(update={"agreements": (overlapping, *others)}))
    store.ingest(SCOPE, A, DATA)
    assert not store.evidence(SCOPE, A, sku="A", as_of=TODAY)
    store.delete(SCOPE, reference("northstar-v1"))
    assert store.evidence(SCOPE, A, sku="A", as_of=TODAY)
    assert CATALOG.agreements[0].state == "published"


def test_access_checked_before_parsing_or_reading(monkeypatch):
    store = Registry(CATALOG)
    store.ingest(SCOPE, A, DATA)
    monkeypatch.setattr(registry, "read_pages", lambda _: pytest.fail("Unexpected parse"))
    for change in (dict(role="staff"), dict(organization_id="a" * 24), dict(document_ids=frozenset())):
        scope = SCOPE.model_copy(update=change)
        with pytest.raises(PermissionError):
            store.ingest(scope, B, DATA)
        with pytest.raises(PermissionError):
            store.evidence(scope, A, sku="A", as_of=TODAY)
        with pytest.raises(PermissionError):
            store.delete(scope, A)
        with pytest.raises(PermissionError):
            store.reindex(scope, A)
    assert store.status(SCOPE, A) == "indexed"


def test_workspace_deduplication_and_immutable_version():
    store = Registry(CATALOG)
    store.ingest(SCOPE, A, DATA)
    assert store.ingest(SCOPE, A, DATA) == "duplicate"
    with pytest.raises(IngestionError, match="duplicate_content"):
        store.ingest(SCOPE, B, DATA)
    with pytest.raises(IngestionError, match="immutable_version"):
        store.ingest(SCOPE, A, DATA + b" ")
    other = Registry(CATALOG.model_copy(update={"organization_id": "b" * 24}))
    scope = SCOPE.model_copy(update={"organization_id": "b" * 24})
    assert other.ingest(scope, A, DATA) == "indexed"
    assert (other.evidence(scope, A, sku="A", as_of=TODAY)[0].chunk_id !=
            store.evidence(SCOPE, A, sku="A", as_of=TODAY)[0].chunk_id)


def test_reject_wrong_supplier_or_version_then_retry():
    store = Registry(CATALOG)
    for wrong in ("northstar-v1", "cedar-v1"):
        with pytest.raises(IngestionError, match="document_mismatch"):
            store.ingest(SCOPE, A, pdf(wrong))
        assert store.status(SCOPE, A) == "failed"
    assert store.ingest(SCOPE, A, DATA) == "indexed"


def test_failed_index_retry_rebuild_and_delete(monkeypatch):
    store = Registry(CATALOG)
    with monkeypatch.context() as patch:
        patch.setattr(registry, "_stage", lambda rows: {rows[0].chunk_id: rows[0]})
        with pytest.raises(IngestionError, match="index_failed"):
            store.ingest(SCOPE, A, DATA)
        assert store.status(SCOPE, A) == "failed"
        assert not store.evidence(SCOPE, A, sku="A", as_of=TODAY)
    store.ingest(SCOPE, A, DATA)
    original = store.evidence(SCOPE, A, sku="A", as_of=TODAY)
    with monkeypatch.context() as patch:
        patch.setattr(registry, "_stage", lambda _: {})
        with pytest.raises(IngestionError, match="index_failed"):
            store.reindex(SCOPE, A)
        assert store.evidence(SCOPE, A, sku="A", as_of=TODAY) == original
    store.reindex(SCOPE, A)
    assert store.evidence(SCOPE, A, sku="A", as_of=TODAY) == original
    store.delete(SCOPE, A)
    store.delete(SCOPE, A)
    assert store.status(SCOPE, A) == "deleted"
    assert not store.evidence(SCOPE, A, sku="A", as_of=TODAY)
    with pytest.raises(IngestionError, match="missing_original"):
        store.reindex(SCOPE, A)
    with pytest.raises(IngestionError, match="inactive_version"):
        store.ingest(SCOPE, A, DATA)


@pytest.mark.parametrize("state", ["superseded", "deleted", "draft"])
def test_unpublished_evidence_never_visible(state):
    rows = list(CATALOG.agreements)
    rows[1] = rows[1].model_copy(update={"state": state})
    store = Registry(CATALOG.model_copy(update={"agreements": tuple(rows)}))
    if state == "draft":
        store.ingest(SCOPE, A, DATA)
    else:
        with pytest.raises(IngestionError, match="inactive_version"):
            store.ingest(SCOPE, A, DATA)
    assert not store.evidence(SCOPE, A, sku="A", as_of=TODAY)


@pytest.mark.parametrize("payload", [b"", b"<html>", b"%PDF-invalid", b"%PDF-x\n%%EOF"])
def test_invalid_files(payload):
    with pytest.raises(IngestionError, match="invalid_pdf"):
        read_pages(payload)


@pytest.mark.parametrize("pages,code", [
    (1, "unreadable_page"), (MAX_PAGES + 1, "page_limit"), (1, "encrypted"),
])
def test_unsupported_pdf(pages, code):
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=100, height=100)
    if code == "encrypted":
        writer.encrypt("fixture-only")
    data = BytesIO()
    writer.write(data)
    with pytest.raises(IngestionError, match=code):
        read_pages(data.getvalue())


def test_file_limit_and_timeout(monkeypatch):
    with pytest.raises(IngestionError, match="file_limit"):
        read_pages(b"%PDF-" + b"x" * MAX_BYTES)

    def timeout(*args, **kwargs):
        raise subprocess.TimeoutExpired("fixture", 8)

    monkeypatch.setattr(subprocess, "run", timeout)
    with pytest.raises(IngestionError, match="extraction_timeout"):
        read_pages(DATA)


def test_large_table_repeats_headers_and_preserves_rows():
    rows = [f"A-{i} | {i} | pieces" for i in range(130)]
    header = "SKU | Quantity | Unit"
    page = "\n".join(["PRODUCT CATALOG / V1", "Example", "SKU A", "Section 1 - Stock",
                      "1.1 Pack sizes", header, *rows, "INVENTRIX / SYNTHETIC FIXTURE Page 1 of 1"])
    chunks = list(sections(page, supplier="Example", kind="catalog", version=1,
                           number=1, total=1, coverage="SKU A"))
    assert len(chunks) > 1
    recovered = []
    for _, text in chunks:
        assert len(text) <= CHUNK_CHARS
        assert text.splitlines()[2] == header
        recovered.extend(text.splitlines()[3:])
    assert recovered == rows


def test_long_clause_repeats_heading_and_preserves_words():
    words = [f"term-{i}" for i in range(400)]
    page = "\n".join(["SUPPLY AGREEMENT / V1", "Example", "SKU A", "Section 1 - Terms",
                      "1.1 Delivery", " ".join(words), "INVENTRIX / SYNTHETIC FIXTURE Page 1 of 1"])
    chunks = list(sections(page, supplier="Example", kind="agreement", version=1,
                           number=1, total=1, coverage="SKU A"))
    assert len(chunks) > 1
    recovered = []
    for _, text in chunks:
        assert len(text) <= CHUNK_CHARS
        assert text.startswith("Section 1 - Terms\n1.1 Delivery\n")
        recovered.extend(text.splitlines()[2].split())
    assert recovered == words


def test_malformed_table_rejected():
    page = "\n".join(["PRODUCT CATALOG / V1", "Example", "SKU A", "Section 1 - Stock",
                      "1.1 Sizes", "SKU | Count | Unit", "A | 12",
                      "INVENTRIX / SYNTHETIC FIXTURE Page 1 of 1"])
    with pytest.raises(IngestionError, match="invalid_table"):
        list(sections(page, supplier="Example", kind="catalog", version=1,
                      number=1, total=1, coverage="SKU A"))


def test_incorrect_page_label_rejected(monkeypatch):
    pages = read_pages(DATA)
    pages.reverse()
    monkeypatch.setattr(registry, "read_pages", lambda _: pages)
    with pytest.raises(IngestionError, match="page_mismatch"):
        Registry(CATALOG).ingest(SCOPE, A, DATA)

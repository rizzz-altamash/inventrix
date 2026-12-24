import json
from datetime import date
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.suppliers.contracts import Catalog
from app.suppliers.resolution import FixtureScope, SupplierResolver
from app.tools.contracts import Stock

FIXTURE = Path(__file__).parent / "fixtures" / "supplier_catalog.json"
AS_OF = date(2026, 12, 25)


@pytest.fixture
def raw():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def build(raw, *, role="admin", org=None, documents=None):
    catalog = Catalog.model_validate_json(json.dumps(raw))
    scope = FixtureScope(
        role=role, organization_id=org or catalog.organization_id,
        document_ids=frozenset(documents if documents is not None else
                               (row.document_id for row in catalog.agreements)),
    )
    return SupplierResolver(catalog, scope)


def test_worked_fixture_maps_stock_to_distinct_agreements(raw):
    resolver = build(raw)
    rows = [
        Stock(sku=sku, name=f"Product {sku}", currentStock=current, minimumStock=minimum)
        for sku, current, minimum in [("A", 5, 10), ("B", 8, 8), ("C", 4, 12)]
    ]
    results = [resolver.resolve(row.sku, as_of=AS_OF) for row in rows]
    for index, result in enumerate(results):
        assert result.organization_id == raw["organization_id"]
        assert result.product_id == raw["products"][index]["product_id"]
        assert result.status == "linked" and len(result.matches) == 1
        match = result.matches[0]
        assert match.supplier_id == raw["suppliers"][index]["supplier_id"]
        assert match.status == "applicable"
        assert match.agreement.document_id == raw["agreements"][index + 1]["document_id"]
        assert match.agreement.version == [2, 1, 1][index]


@pytest.mark.parametrize("name,status", [
    (" NorthStar  Components ", "candidate"), ("ＮＳ   components", "candidate"),
    ("shared trading", "ambiguous"), ("North", "missing"), ("", "missing"),
])
def test_exact_normalized_candidates_only(raw, name, status):
    resolver = build(raw)
    result = resolver.candidates(name)
    assert result.status == status
    if status == "ambiguous":
        assert result.supplier_ids == tuple(s["supplier_id"] for s in raw["suppliers"][:2])
    assert resolver.resolve("E", as_of=AS_OF).status == "unverified"


@pytest.mark.parametrize("sku,status", [
    ("D", "missing_link"), ("E", "unverified"), ("UNKNOWN", "unknown_product"),
])
def test_no_inferred_links(raw, sku, status):
    result = build(raw).resolve(sku, as_of=AS_OF)
    assert result.status == status and not result.matches


def test_tenant_and_role_isolation(raw):
    with pytest.raises(PermissionError):
        build(raw, role="staff")
    with pytest.raises(PermissionError):
        build(raw, org="f" * 24)
    first = build(raw)
    raw["organization_id"] = "f" * 24
    raw["suppliers"][0]["aliases"] = ["Another company"]
    raw["agreements"] = []
    second = build(raw)
    assert second.candidates("Northstar").status == "missing"
    assert second.resolve("A", as_of=AS_OF).matches[0].status == "no_evidence"
    assert first.resolve("A", as_of=AS_OF).matches[0].status == "applicable"


def test_inaccessible_documents_same_as_absent(raw):
    restricted = build(raw, documents=[]).resolve("A", as_of=AS_OF)
    raw["agreements"] = []
    assert restricted == build(raw).resolve("A", as_of=AS_OF)
    assert restricted.matches[0].agreement is None
    assert restricted.matches[0].status == "no_evidence"


def test_unavailable_document_cannot_trigger_a_visible_conflict(raw):
    current = raw["agreements"][1]
    raw["agreements"].append({**current, "document_id": "d" * 24})
    resolver = build(raw, documents=[current["document_id"]])
    result = resolver.resolve("A", as_of=AS_OF)
    assert result.matches[0].status == "applicable"
    assert "d" * 24 not in result.model_dump_json()


def test_exact_name_does_not_create_a_link(raw):
    resolver = build(raw)
    assert resolver.candidates("Northstar Components").status == "candidate"
    assert resolver.resolve("E", as_of=AS_OF).matches == ()


def test_unverified_preference_is_rejected(raw):
    raw["links"][3]["preferred"] = True
    with pytest.raises(ValidationError):
        build(raw)


@pytest.mark.parametrize("day,expected", [
    (date(2024, 12, 31), None), (date(2025, 1, 1), 1),
    (date(2025, 12, 31), 1), (date(2026, 1, 1), 2),
])
def test_half_open_effective_interval(raw, day, expected):
    ref = build(raw).resolve("A", as_of=day).matches[0].agreement
    assert (ref.version if ref else None) == expected


@pytest.mark.parametrize("state", ["draft", "superseded", "deleted"])
def test_unpublished_versions_never_qualify(raw, state):
    raw["agreements"][1]["state"] = state
    assert build(raw).resolve("A", as_of=AS_OF).matches[0].status == "no_evidence"


@pytest.mark.parametrize("new_document", [False, True])
def test_overlapping_agreements_require_review(raw, new_document):
    old = raw["agreements"][0]
    del old["expires_before"]
    if new_document:
        old["document_id"] = "d" * 24
    match = build(raw).resolve("A", as_of=AS_OF).matches[0]
    assert match.status == "conflict" and match.agreement is None


def test_multiple_suppliers_and_product_specific_scope(raw):
    result = build(raw).resolve("F", as_of=AS_OF)
    assert [(m.preferred, m.status) for m in result.matches] == [
        (False, "no_evidence"), (True, "applicable"),
    ]
    raw["links"][-2]["preferred"] = True
    conflict = build(raw).resolve("F", as_of=AS_OF)
    assert conflict.preference_conflict and len(conflict.matches) == 2
    raw["links"][-2].update(preferred=False, state="pending")
    partial = build(raw).resolve("F", as_of=AS_OF)
    assert partial.pending_links and len(partial.matches) == 1


@pytest.mark.parametrize("section,field,value", [
    ("links", "supplier_id", "f" * 24), ("links", "product_id", "f" * 24),
    ("products", "sku", "B"), ("suppliers", "supplier_id", "invalid"),
    ("agreements", "products", []), ("agreements", "products", ["f" * 24]),
    ("agreements", "expires_before", "2025-01-01"), ("agreements", "version", 2),
    ("agreements", "state", "unknown"), ("agreements", "organization_id", "f" * 24),
])
def test_reject_malformed_snapshots(raw, section, field, value):
    raw[section][0][field] = value
    with pytest.raises(ValidationError):
        build(raw)


def test_reject_document_reassignment(raw):
    raw["agreements"][0]["supplier_id"] = raw["suppliers"][1]["supplier_id"]
    with pytest.raises(ValidationError):
        build(raw)


@pytest.mark.parametrize("section", ["suppliers", "products", "links"])
def test_reject_duplicate_identity(raw, section):
    raw[section].append(raw[section][0])
    with pytest.raises(ValidationError):
        build(raw)

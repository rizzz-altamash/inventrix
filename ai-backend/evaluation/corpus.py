"""Fixed synthetic Phase 1E sources. Case labels are independent of search output."""

from datetime import date
from pathlib import Path

from app.ingestion.registry import Registry
from app.suppliers.contracts import Catalog
from app.suppliers.resolution import FixtureScope, Reference

ROOT = Path(__file__).resolve().parents[1] / "tests/fixtures"
AS_OF = date(2026, 12, 25)
CATALOG = Catalog.model_validate_json((ROOT / "supplier_catalog.json").read_bytes())
FILES = {
    "northstar-v1": Reference(document_id="00000000000000000000012d", version=1),
    "northstar-v2": Reference(document_id="00000000000000000000012d", version=2),
    "riverbend-v1": Reference(document_id="00000000000000000000012e", version=1),
    "cedar-v1": Reference(document_id="00000000000000000000012f", version=1),
    "riverbend-catalog-v1": Reference(document_id="000000000000000000000130", version=1),
}
ADMIN = FixtureScope(organization_id=CATALOG.organization_id, role="admin",
                     document_ids=frozenset(ref.document_id for ref in FILES.values()))


def load_registry():
    store = Registry(CATALOG)
    for name, ref in FILES.items():
        store.ingest(ADMIN, ref, (ROOT / "pdfs" / f"{name}.pdf").read_bytes())
    return store


def label(chunk):
    for name, ref in FILES.items():
        if (ref.document_id, ref.version) == (chunk.document.document_id, chunk.document.version):
            return f"{name}:{chunk.page}"
    raise ValueError("Unknown fixture reference")

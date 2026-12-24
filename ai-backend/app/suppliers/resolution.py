"""Pure synthetic joins. Scope comes from the fixture harness, never a browser."""

from dataclasses import dataclass
from datetime import date
from typing import Literal
from unicodedata import normalize

from pydantic import Field

from ..security.access import ObjectId
from ..tools.contracts import Sku, StrictModel
from .contracts import Catalog, Name


class FixtureScope(StrictModel):
    organization_id: ObjectId
    role: Literal["admin", "staff"]
    document_ids: frozenset[ObjectId] = Field(max_length=5000)


class CandidateMatch(StrictModel):
    status: Literal["missing", "candidate", "ambiguous"]
    supplier_ids: tuple[ObjectId, ...]


class Reference(StrictModel):
    document_id: ObjectId
    version: int


class SupplierMatch(StrictModel):
    supplier_id: ObjectId
    preferred: bool
    status: Literal["applicable", "no_evidence", "conflict"]
    agreement: Reference | None = None


class Resolution(StrictModel):
    organization_id: ObjectId
    sku: Sku
    as_of: date
    product_id: ObjectId | None
    status: Literal["unknown_product", "missing_link", "unverified", "linked"]
    matches: tuple[SupplierMatch, ...] = ()
    pending_links: bool = False
    preference_conflict: bool = False


def _key(value: Name) -> str:
    return " ".join(normalize("NFKC", value).casefold().split())


@dataclass(frozen=True, repr=False)
class SupplierResolver:
    catalog: Catalog
    scope: FixtureScope

    def __post_init__(self):
        if self.scope.role != "admin" or self.scope.organization_id != self.catalog.organization_id:
            raise PermissionError("Supplier access denied")

    def candidates(self, name: str) -> CandidateMatch:
        """Suggest review candidates only. Never create or infer a product link."""
        if not isinstance(name, str) or len(name) > 160:
            raise ValueError("Invalid supplier name")
        key = _key(name)
        ids = sorted(
            row.supplier_id for row in self.catalog.suppliers
            if any(_key(label) == key for label in (row.name, *row.aliases))
        )
        status = "missing" if not ids else "candidate" if len(ids) == 1 else "ambiguous"
        return CandidateMatch(status=status, supplier_ids=tuple(ids))

    def resolve(self, sku: str, *, as_of: date) -> Resolution:
        if type(as_of) is not date:
            raise ValueError("An explicit business date is required")
        product = next((p for p in self.catalog.products if p.sku == sku), None)
        base = dict(organization_id=self.scope.organization_id, sku=sku, as_of=as_of)
        if product is None:
            return Resolution(**base, product_id=None, status="unknown_product")

        pid = product.product_id
        links = [link for link in self.catalog.links if link.product_id == pid]
        verified = {link.supplier_id: link for link in links if link.state == "verified"}
        if not verified:
            return Resolution(**base, product_id=pid, pending_links=bool(links),
                              status="unverified" if links else "missing_link")

        allowed = {sid: [] for sid in verified}
        for row in self.catalog.agreements:
            if row.document_id not in self.scope.document_ids or row.supplier_id not in verified:
                continue
            if row.state != "published" or row.effective_from > as_of:
                continue
            if row.expires_before is not None and as_of >= row.expires_before:
                continue
            if row.products == "all" or pid in row.products:
                allowed[row.supplier_id].append(row)

        matches = []
        for sid, rows in sorted(allowed.items()):
            # Multiple eligible versions or documents require explicit precedence.
            ref = None
            status = "no_evidence"
            if len(rows) == 1:
                status = "applicable"
                ref = Reference(document_id=rows[0].document_id, version=rows[0].version)
            elif rows:
                status = "conflict"
            matches.append(SupplierMatch(
                supplier_id=sid, preferred=verified[sid].preferred, agreement=ref,
                status=status,
            ))
        return Resolution(
            **base, product_id=pid, status="linked", matches=tuple(matches),
            pending_links=len(links) != len(verified),
            preference_conflict=sum(link.preferred for link in verified.values()) > 1,
        )

"""One immutable, organization-owned snapshot. No database or service access."""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import Field, StringConstraints, model_validator

from ..security.access import ObjectId
from ..tools.contracts import Sku, StrictModel

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class Supplier(StrictModel):
    supplier_id: ObjectId
    name: Name
    aliases: tuple[Name, ...] = Field(default=(), max_length=32)


class Product(StrictModel):
    product_id: ObjectId
    sku: Sku


class Link(StrictModel):
    product_id: ObjectId
    supplier_id: ObjectId
    state: Literal["verified", "pending"]
    preferred: bool = False


class DocumentVersion(StrictModel):
    supplier_id: ObjectId
    document_id: ObjectId
    version: int = Field(ge=1)
    state: Literal["draft", "published", "superseded", "deleted"]
    effective_from: date
    expires_before: date | None = None
    products: Literal["all"] | Annotated[tuple[ObjectId, ...], Field(max_length=1000)]

    @model_validator(mode="after")
    def validate_scope(self) -> Self:
        if self.expires_before is not None and self.expires_before <= self.effective_from:
            raise ValueError("Agreement end must follow its start")
        if self.products != "all" and (
            not self.products or len(set(self.products)) != len(self.products)
        ):
            raise ValueError("Specify distinct products or explicitly select all")
        return self


class Agreement(DocumentVersion):
    kind: Literal["agreement"] = "agreement"


class ProductCatalog(DocumentVersion):
    kind: Literal["catalog"] = "catalog"


class Catalog(StrictModel):
    organization_id: ObjectId
    suppliers: tuple[Supplier, ...] = Field(max_length=1000)
    products: tuple[Product, ...] = Field(max_length=1000)
    links: tuple[Link, ...] = Field(max_length=5000)
    agreements: tuple[Agreement, ...] = Field(max_length=5000)
    product_catalogs: tuple[ProductCatalog, ...] = Field(default=(), max_length=5000)

    @model_validator(mode="after")
    def validate_references(self) -> Self:
        suppliers = {s.supplier_id for s in self.suppliers}
        products = {p.product_id for p in self.products}
        if len(suppliers) != len(self.suppliers) or len(products) != len(self.products):
            raise ValueError("Duplicate canonical identity")
        if len({p.sku for p in self.products}) != len(products):
            raise ValueError("Duplicate workspace SKU")

        pairs = set()
        for link in self.links:
            pair = (link.product_id, link.supplier_id)
            if link.product_id not in products or link.supplier_id not in suppliers:
                raise ValueError("Unresolved product or supplier reference")
            if pair in pairs or (link.preferred and link.state != "verified"):
                raise ValueError("Duplicate link or unverified preference")
            pairs.add(pair)

        owners = {}
        versions = set()
        for row in (*self.agreements, *self.product_catalogs):
            key = (row.document_id, row.version)
            if key in versions or row.supplier_id not in suppliers:
                raise ValueError("Duplicate version or unresolved supplier")
            owner = (row.supplier_id, row.kind)
            if owners.setdefault(row.document_id, owner) != owner:
                raise ValueError("A document cannot change supplier or kind across versions")
            if row.products != "all" and not set(row.products) <= products:
                raise ValueError("Unresolved agreement product")
            versions.add(key)
        return self

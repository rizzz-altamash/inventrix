"""Single-process evidence registry. Only complete, verified batches become visible."""

from dataclasses import dataclass
from datetime import date
from hashlib import sha256
from threading import RLock
from typing import Literal

from ..suppliers.contracts import Agreement, Catalog, ProductCatalog
from ..suppliers.resolution import FixtureScope, Reference, SupplierResolver
from .extraction import CHUNKER, MAX_BYTES, MAX_CHUNKS, IngestionError, read_pages, sections

Document = Agreement | ProductCatalog


@dataclass(frozen=True, repr=False)
class Chunk:
    organization_id: str
    document: Document
    content_hash: str
    page: int
    section: str
    index: int
    text: str
    chunk_id: str
    chunker: str = CHUNKER
    access: Literal["admin"] = "admin"


@dataclass(frozen=True, repr=False)
class Batch:
    original: bytes
    digest: str
    chunks: tuple[Chunk, ...]


def _stage(chunks: tuple[Chunk, ...]) -> dict[str, Chunk]:
    """Verify local evidence independently of the downstream vector index."""
    return {row.chunk_id: row for row in chunks}


class Registry:
    def __init__(self, catalog: Catalog, *, workspace: bool = False):
        self._workspace = workspace
        self._catalog = catalog
        self._versions = {
            Reference(document_id=row.document_id, version=row.version): row
            for row in (*catalog.agreements, *catalog.product_catalogs)
        }
        self._batches: dict[Reference, Batch] = {}
        self._failed: set[Reference] = set()
        self._deleted: set[Reference] = set()
        self._lock = RLock()

    def _authorize(self, scope: FixtureScope, ref: Reference) -> Document:
        if (scope.organization_id != self._catalog.organization_id or scope.role != "admin"
                or ref.document_id not in scope.document_ids or ref not in self._versions):
            raise PermissionError("Document access denied")
        return self._versions[ref]

    def status(self, scope: FixtureScope, ref: Reference) -> str:
        with self._lock:
            row = self._authorize(scope, ref)
            if ref in self._deleted or row.state == "deleted":
                return "deleted"
            if ref in self._batches:
                return "indexed"
            return "failed" if ref in self._failed else "absent"

    def ingest(self, scope: FixtureScope, ref: Reference, data: bytes) -> str:
        with self._lock:
            row = self._authorize(scope, ref)
            if row.state not in ("draft", "published") or ref in self._deleted:
                raise IngestionError("inactive_version")
            if not isinstance(data, bytes) or len(data) > MAX_BYTES:
                raise IngestionError("invalid_file")
            digest = sha256(data).hexdigest()
            existing = self._batches.get(ref)
            if existing:
                if existing.digest != digest:
                    raise IngestionError("immutable_version")
                return "duplicate"
            if any(batch.digest == digest for batch in self._batches.values()):
                raise IngestionError("duplicate_content")
            try:
                self._publish(ref, row, data, digest)
            except IngestionError:
                self._failed.add(ref)
                raise
            return "indexed"

    def _publish(self, ref: Reference, row: Document, data: bytes, digest: str) -> None:
        supplier = next(s.name for s in self._catalog.suppliers if s.supplier_id == row.supplier_id)
        skus = {product.product_id: product.sku for product in self._catalog.products}
        coverage = "All verified products"
        if row.products != "all":
            prefix = "SKU " if len(row.products) == 1 else "SKUs "
            coverage = prefix + " and ".join(skus[pid] for pid in row.products)

        org = self._catalog.organization_id
        pages = read_pages(data)
        chunks = []
        for number, page in enumerate(pages, 1):
            for section, text in sections(
                page, supplier=supplier, kind=row.kind, version=row.version, number=number,
                total=len(pages), coverage=coverage, workspace=self._workspace,
            ):
                if len(chunks) >= MAX_CHUNKS:
                    raise IngestionError("chunk_limit")
                index = len(chunks)
                identity = f"{org}/{row.supplier_id}/{row.document_id}/{row.version}/{digest}"
                key = sha256(f"{identity}/{CHUNKER}/{number}/{index}".encode()).hexdigest()
                chunks.append(Chunk(org, row, digest, number, section, index, text, key))

        expected = tuple(chunks)
        try:
            staged = _stage(expected)
            if not expected or len(staged) != len(expected) or any(
                staged.get(chunk.chunk_id) != chunk for chunk in expected
            ):
                raise ValueError
        except Exception:
            raise IngestionError("index_failed") from None
        self._batches[ref] = Batch(data, digest, tuple(staged[c.chunk_id] for c in expected))
        self._failed.discard(ref)

    def reindex(self, scope: FixtureScope, ref: Reference) -> None:
        with self._lock:
            row = self._authorize(scope, ref)
            if ref not in self._batches:
                raise IngestionError("missing_original")
            current = self._batches[ref]
            self._publish(ref, row, current.original, current.digest)

    def delete(self, scope: FixtureScope, ref: Reference) -> None:
        with self._lock:
            row = self._authorize(scope, ref)
            if ref in self._deleted:
                return
            # Keep the resolver's private snapshot in sync with the tombstone.
            field = "agreements" if isinstance(row, Agreement) else "product_catalogs"
            removed = row.model_copy(update={"state": "deleted"})
            rows = tuple(removed if item == row else item for item in getattr(self._catalog, field))
            self._catalog = self._catalog.model_copy(update={field: rows})
            self._versions[ref] = removed
            self._deleted.add(ref)
            self._batches.pop(ref, None)
            self._failed.discard(ref)

    def skus(self, chunk: Chunk):
        products = chunk.document.products
        if products == "all":
            raise ValueError("Explicit product scope required")
        return sorted(row.sku for row in self._catalog.products if row.product_id in products)

    def indexable(self, scope: FixtureScope) -> tuple[Chunk, ...]:
        """Authorized ingestion snapshot, including historical published versions."""
        with self._lock:
            SupplierResolver(self._catalog, scope)
            return tuple(
                chunk for ref, batch in self._batches.items()
                if ref.document_id in scope.document_ids and self._versions[ref].state == "published"
                for chunk in batch.chunks
            )

    def eligible(self, scope: FixtureScope, *, sku: str, as_of: date) -> dict[str, Chunk]:
        """Derive allowed evidence IDs from the current registry, never from query text."""
        with self._lock:
            SupplierResolver(self._catalog, scope)
            return {
                chunk.chunk_id: chunk for ref in self._batches
                if ref.document_id in scope.document_ids
                for chunk in self.evidence(scope, ref, sku=sku, as_of=as_of)
            }

    def evidence(self, scope: FixtureScope, ref: Reference, *, sku: str, as_of: date) -> tuple[Chunk, ...]:
        with self._lock:
            row = self._authorize(scope, ref)
            batch = self._batches.get(ref)
            if not batch or row.state != "published":
                return ()
            resolution = SupplierResolver(self._catalog, scope).resolve(sku, as_of=as_of)
            if isinstance(row, Agreement):
                if any(m.agreement == ref for m in resolution.matches):
                    return batch.chunks
                return ()

            if not any(m.supplier_id == row.supplier_id for m in resolution.matches):
                return ()
            applicable = [
                doc for doc in self._catalog.product_catalogs
                if doc.document_id == row.document_id and doc.state == "published"
                and doc.effective_from <= as_of
                and (doc.expires_before is None or as_of < doc.expires_before)
                and (doc.products == "all" or resolution.product_id in doc.products)
            ]
            return batch.chunks if applicable == [row] else ()

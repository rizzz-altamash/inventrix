"""Operator-reviewed workspace snapshots, separate from evaluation collections."""

import asyncio
from dataclasses import dataclass, replace
from time import monotonic
from hashlib import sha256

from bson import ObjectId

from .agents.evidence import TOPICS, extract
from .agents.guards import safe_content
from .ingestion.registry import Registry
from .retrieval.cloud import WORKSPACE, PersistentIndex
from .suppliers.contracts import Catalog
from .suppliers.resolution import FixtureScope, Reference


@dataclass
class Bundle:
    catalog: Catalog
    scope: FixtureScope
    registry: Registry
    revision: str
    index: PersistentIndex | None = None

    @property
    def collection(self):
        return WORKSPACE

    def close(self):
        if self.index:
            self.index.close()


def empty(org, role):
    catalog = Catalog(organization_id=org, suppliers=(), products=(), links=(), agreements=())
    scope = FixtureScope(organization_id=org, role=role, document_ids=frozenset())
    return Bundle(catalog, scope, Registry(catalog, workspace=True), "")


def build(org, raw, files):
    catalog = Catalog.model_validate_json(raw)
    if (catalog.organization_id != org or catalog.product_catalogs or
            not 1 <= len(files) == len(catalog.agreements) <= 12 or
            sum(map(len, files)) > 8 * 1024 * 1024 or
            any(not safe_content(s.name) for s in catalog.suppliers)):
        raise ValueError("Invalid agreement snapshot")
    scope = FixtureScope(organization_id=org, role="admin",
                         document_ids=frozenset(a.document_id for a in catalog.agreements))
    registry = Registry(catalog, workspace=True)
    digest = sha256(catalog.model_dump_json().encode())
    verified = {(link.product_id, link.supplier_id) for link in catalog.links if link.state == "verified"}
    for row, data in zip(catalog.agreements, files, strict=True):
        if row.state != "published" or row.products == "all" or any(
                (pid, row.supplier_id) not in verified for pid in row.products):
            raise ValueError("Explicit verified product links required")
        digest.update(sha256(data).digest())
        registry.ingest(scope, Reference(document_id=row.document_id, version=row.version), data)
    chunks = registry.indexable(scope)
    if not chunks or any(not safe_content(c.text) for c in chunks):
        raise ValueError("Invalid agreement content")
    supported = {(c.document.document_id, c.document.version) for c in chunks
                 if any(extract(c, "CHECK", topic, False) for topic in TOPICS)}
    if len(supported) != len(files):
        raise ValueError("Every agreement needs a supported clause")
    return Bundle(catalog, scope, registry, digest.hexdigest())


async def verify_products(db, catalog):
    expected = {ObjectId(p.product_id): p.sku for p in catalog.products}
    org = ObjectId(catalog.organization_id)
    query = {"_id": {"$in": list(expected)}, "organizationId": org, "status": "active",
             "$expr": {"$and": [{"$eq": ["$organizationId", org]}, {"$eq": ["$status", "active"]}]}}
    rows = await db.products.find(query, {"sku": 1}, max_time_ms=1500).to_list(length=len(expected))
    if {r["_id"]: r["sku"] for r in rows} != expected:
        raise PermissionError("Product mapping changed")


async def current(db, bundle):
    if bundle.revision:
        org = ObjectId(bundle.catalog.organization_id)
        row = await db.ai_agreements.find_one({"_id": org}, {"revision": 1, "enabled": 1})
        if not row or row.get("enabled") is not True or row.get("revision") != bundle.revision:
            raise PermissionError("Agreement changed")
        await verify_products(db, bundle.catalog)


async def snapshot(state, org, row):
    """Reuse only parsed evidence. Authorization and index verification stay per request."""
    raw, files = row["catalog"], row["files"]
    if not 1 <= len(files) <= 12 or sum(map(len, files)) > 8 * 1024 * 1024:
        raise ValueError("Invalid snapshot size")
    key = (org, row["revision"], sha256(raw.encode() if isinstance(raw, str) else raw).digest(),
           tuple(sha256(data).digest() for data in files))
    now = monotonic()
    cache = getattr(state, "parsed_agreements", {})
    for previous, (deadline, _) in list(cache.items()):
        if deadline <= now or (previous[0] == org and previous != key):
            del cache[previous]
    if key in cache:
        return replace(cache[key][1])
    bundle = await asyncio.to_thread(build, org, raw, files)
    if bundle.revision != row["revision"]:
        raise PermissionError
    if len(cache) >= 2:
        del cache[next(iter(cache))]
    cache[key] = (now + 60, bundle)
    state.parsed_agreements = cache
    return replace(bundle)


async def load(state, claims):
    if claims.role != "admin":
        raise PermissionError
    if not state.documents:
        return empty(claims.org, claims.role)
    row = await state.inventory.ai_agreements.find_one({"_id": ObjectId(claims.org)})
    if not row or row.get("enabled") is not True:
        return empty(claims.org, claims.role)
    bundle = await snapshot(state, claims.org, row)
    await verify_products(state.inventory, bundle.catalog)
    index = PersistentIndex(state.cloud, bundle.registry, bundle.scope, state.encoder, collection=WORKSPACE)
    bundle.index = await asyncio.to_thread(index.verified)
    return bundle

"""Read-only synthetic tools and selected, pre-indexed cloud evidence."""

import asyncio
import json
from base64 import b64encode
from datetime import UTC, datetime
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal

from bson import ObjectId
from fastapi import HTTPException
from pydantic import Field, TypeAdapter, ValidationError
from pymongo.errors import PyMongoError

from .agents.evidence import TOPICS, extract
from .agents.grounded import ask_grounded
from .agents.workflow import Agent
from .security.access import ObjectId as Id
from .agreements import Bundle
from .ingestion.registry import Registry
from .retrieval.cloud import RECRUITER, PersistentIndex
from .retrieval.search import RetrievalError
from .suppliers.contracts import Catalog
from .suppliers.resolution import FixtureScope, Reference
from .tools.contracts import LowStockCall, Result, Sku, Stock, StockCall, StrictModel, Summary, SummaryCall

ASSETS = Path(__file__).with_name("recruiter_assets")
ORG = "f" * 24


class Selection(StrictModel):
    demo: tuple[Sku, ...] = Field(min_length=1, max_length=8)


class InventorySelection(Selection):
    linkedIds: tuple[Id, ...] | None = Field(default=None, min_length=8, max_length=8)


class Prepare(InventorySelection):
    prepare: Literal[True]


class Preview(Selection):
    preview: Literal[True]


class Question(InventorySelection):
    question: str = Field(min_length=1, max_length=500)


class Source(Selection):
    sku: Sku
    chunk: Annotated[str, Field(pattern="^[a-f0-9]{64}$")]


REQUEST = TypeAdapter(Prepare | Preview | Question | Source)


class Recruiter:
    """Local originals verify citations. All vector searches target the hosted collection."""

    def __init__(self, encoder, cloud, products):
        self.encoder = encoder
        self.lock = Lock()
        self.cloud = cloud
        self.products = products
        self.index = None
        self.rows = {}
        self.vendors = {}
        self.references = {}
        catalog = dict(organization_id=ORG, suppliers=[], products=[], links=[], agreements=[])
        for i, item in enumerate(json.loads((ASSETS / "catalog.json").read_text()), 1):
            supplier, version = item.pop("supplier"), item.pop("version")
            stock = Stock.model_validate(item)
            self.rows[stock.sku] = stock
            self.vendors[stock.sku] = supplier
            pid, sid, doc = (f"{kind}{i:023x}" for kind in "abc")
            self.references[stock.sku] = Reference(document_id=doc, version=version)
            catalog["products"].append(dict(product_id=pid, sku=stock.sku))
            catalog["suppliers"].append(dict(supplier_id=sid, name=supplier))
            catalog["links"].append(dict(product_id=pid, supplier_id=sid, state="verified"))
            catalog["agreements"].append(dict(supplier_id=sid, document_id=doc, version=version,
                                              products=[pid], state="published", effective_from="2026-01-01"))
        self.catalog = Catalog.model_validate_json(json.dumps(catalog))
        self.registry = Registry(self.catalog)

    def scope(self, keys):
        return FixtureScope(organization_id=ORG, role="admin",
                            document_ids=frozenset(self.references[key].document_id for key in keys))

    def originals(self):
        """Parse the application-owned originals once, without computing any vectors."""
        for sku, ref in self.references.items():
            scope = self.scope([sku])
            self.registry.ingest(scope, ref, (ASSETS / (sku + ".pdf")).read_bytes())
            chunks = self.registry.indexable(scope)
            if len(chunks) != 5 or any(
                    sum(bool(extract(c, sku, topic, False)) for c in chunks) != 1 for topic in TOPICS):
                raise ValueError("Unexpected sample agreement")
        return self.scope(self.rows)

    def connect(self):
        try:
            with self.lock:
                if self.index is None:
                    scope = self.originals()
                    self.index = PersistentIndex(self.cloud, self.registry, scope, self.encoder,
                                                 collection=RECRUITER).verified()
                return self.index
        except Exception:
            raise RetrievalError("Recruiter index unavailable") from None

    def close(self):
        if self.index is not None:
            self.index.close()

    async def linked(self, inventory, org, ids):
        owner = ObjectId(org)
        keys = [ObjectId(value) for value in ids]
        docs = await inventory.products.find({
            "_id": {"$in": keys}, "organizationId": owner, "status": "active",
            "$expr": {"$and": [{"$eq": ["$organizationId", owner]}, {"$eq": ["$status", "active"]}]}
        }, {"_id": 1, "supplier.name": 1, **dict.fromkeys(Stock.model_fields, 1)},
            max_time_ms=1500).to_list(length=8)
        by_id = {doc["_id"]: doc for doc in docs}
        if len(by_id) != 8:
            raise RetrievalError("Linked inventory unavailable")
        rows = []
        for sku, key in zip(self.rows, keys, strict=True):
            doc = by_id[key]
            if (doc.get("sku") != sku or doc.get("name") != self.rows[sku].name
                    or not isinstance(doc.get("supplier"), dict) or doc["supplier"].get("name") != self.vendors[sku]):
                raise RetrievalError("Product relationship changed")
            rows.append(Stock.model_validate({k: doc.get(k) for k in Stock.model_fields}))
        return tuple(rows)

    async def read(self, scope, call, *, links=None, claims=None, inventory=None):
        if scope.organization_id != ORG or not isinstance(call, (StockCall, SummaryCall, LowStockCall)):
            raise PermissionError
        if links:
            if not claims.publicDemo or len(set(links)) != 8:
                raise PermissionError
            rows = await self.linked(inventory, claims.org, links)
            if isinstance(call, StockCall):
                rows = tuple(r for r in rows if r.sku == call.sku)
            return self.result(rows, call)
        # Only fixed demo IDs and the demo dataset are eligible. There is no
        # browser-provided collection, tenant filter or query language.
        ids = [call.sku] if isinstance(call, StockCall) and call.sku in self.rows else list(self.rows)
        if isinstance(call, StockCall) and call.sku not in self.rows:
            ids = []
        docs = await self.products.find(
            {"_id": {"$in": ids}, "dataset": RECRUITER},
            {"_id": 1, **dict.fromkeys(Stock.model_fields, 1)}, max_time_ms=1500
        ).to_list(length=8)
        found = {doc.pop("_id"): Stock.model_validate(doc) for doc in docs}
        if found != {sku: self.rows[sku] for sku in ids}:
            raise RetrievalError("Demo inventory incomplete or changed")
        rows = tuple(found[sku] for sku in ids)
        return self.result(rows, call)

    @staticmethod
    def result(rows, call):
        low = tuple(r for r in rows if r.currentStock <= r.minimumStock)
        if isinstance(call, SummaryCall):
            result = (Summary(activeProducts=len(rows), totalUnits=sum(r.currentStock for r in rows),
                              lowStockProducts=len(low), outOfStockProducts=sum(r.currentStock == 0 for r in rows)),)
        else:
            result = low[:call.limit] if isinstance(call, LowStockCall) else rows
        return Result(tool=call.tool, retrieved_at=datetime.now(UTC), rows=result,
                      status="ok" if result or not isinstance(call, StockCall) else "not_found")

    async def respond(self, body, planner, generator, render, claims=None, inventory=None):
        item = REQUEST.validate_json(body)
        if len(set(item.demo)) != len(item.demo) or not set(item.demo) <= self.rows.keys():
            raise HTTPException(400)
        if isinstance(item, Preview):
            if len(item.demo) != 1:
                raise HTTPException(400)
            pdf = (ASSETS / (item.demo[0] + ".pdf")).read_bytes()
            return {"pdf": b64encode(pdf).decode("ascii")}
        scope = self.scope(item.demo)

        async def read(current, call):
            if item.linkedIds and claims.role != "admin" and isinstance(call, SummaryCall):
                raise PermissionError
            return await self.read(current, call, links=item.linkedIds, claims=claims, inventory=inventory)

        if isinstance(item, Prepare):
            try:
                await asyncio.to_thread(self.connect)
                await read(scope, LowStockCall(tool="get_low_stock_products", limit=8))
            except (RetrievalError, PyMongoError, ValidationError):
                raise HTTPException(424) from None
            return {"ready": item.demo, "chunks": len(self.registry.indexable(scope))}
        index = await asyncio.to_thread(self.connect)
        today = datetime.now(UTC).date()
        if isinstance(item, Source):
            chunk = self.registry.eligible(scope, sku=item.sku, as_of=today).get(item.chunk)
            if not chunk or not any(extract(chunk, item.sku, t, False) for t in TOPICS):
                raise HTTPException(404)
            return {"quote": chunk.text}
        agent = Agent(lambda: scope, planner, read, self.catalog, self.registry, index, today,
                      retrieval_threshold=0.70, batch_hybrid=True)
        reply = await ask_grounded(agent, generator, item.question)
        output = render(reply, Bundle(self.catalog, scope, self.registry, ""))
        answer = reply.answer
        if answer.route == "HYBRID" and answer.inventory:
            low = {r.sku for r in answer.inventory.rows}
            evaluated = {c.sku for c in answer.citations}
            uncertain = {c.sku for c in answer.citations if c.comparison == "uncertain"}
            missing = low - set(item.demo)
            details = [f"Evaluated {len(evaluated)} of {len(low)} low-stock products."]
            for label, keys in (("Agreement not selected", missing), ("Further evidence needed", low - evaluated - missing),
                                ("Uncertain delivery range", uncertain)):
                if keys:
                    details.append(label + " — " + ", ".join(sorted(keys)) + ".")
            if "limit" in answer.text or ("refine" in answer.trace and low - evaluated - missing):
                details.append("Retrieval limit reached.")
            output["text"] += "\n" + " ".join(details)
        return {**output, "route": answer.route}

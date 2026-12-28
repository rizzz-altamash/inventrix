"""Bounded, signed inventory operations against an injected async database."""

import asyncio
import time
from datetime import UTC, datetime, timedelta
from itertools import batched

from bson import ObjectId
from fastapi import HTTPException
from pydantic import ValidationError
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from ..document_items import MAX_ITEMS, References
from ..security.access import AccessVerifier, DocumentStockClaims, ToolClaims
from .contracts import (
    Counts, Details, DetailsCall, LowStockCall, Movement, MovementsCall,
    Result, Stock, StockCall, Summary, SummaryCall, ToolCall,
)

SUMMARY_LIMIT = 1000


def _validate(schema, document):
    # Mongoose Number can arrive as a BSON double. Never round fractional stock.
    fields = {
        key: int(value) if isinstance(value, float) and value.is_integer() else value
        for key, value in document.items()
    }
    return schema.model_validate(fields)


async def _find(collection, query, projection, order, limit, **options):
    cursor = collection.find(query, projection, max_time_ms=1200, **options).sort(order).limit(limit)
    async with cursor:
        return await cursor.to_list(length=limit)


async def execute_inventory(token: str, verifier: AccessVerifier, db: AsyncDatabase, *,
                            expected: tuple[str, str, ToolCall] | None = None,
                            chat_only: bool = False, authorize=None) -> Result:
    """Only entry point. The signed call is the entire input to the query builder."""
    grant = verifier.verify_tool(token)
    if chat_only and not isinstance(grant.call, (StockCall, LowStockCall, SummaryCall)):
        raise HTTPException(403)
    if expected is not None and (grant.org, grant.role, grant.call) != expected:
        raise HTTPException(403)
    if grant.role == "staff" and not isinstance(grant.call, (StockCall, LowStockCall)):
        raise HTTPException(403)
    if authorize:
        await authorize(grant)
    try:
        async with asyncio.timeout(2):
            return await _read(grant, db)
    except (PyMongoError, TimeoutError, ValidationError, ValueError, KeyError):
        raise HTTPException(503) from None


async def document_stock(grant: DocumentStockClaims, db: AsyncDatabase, refs: References) -> Result:
    """Called only after verifying a dedicated, document-bound stock grant."""
    try:
        async with asyncio.timeout(2):
            return await _read(grant, db, refs)
    except (PyMongoError, TimeoutError, ValidationError, ValueError, KeyError):
        raise HTTPException(503) from None


async def _read(grant: ToolClaims | DocumentStockClaims, db: AsyncDatabase,
                refs: References | None = None) -> Result:
    call = grant.call
    org = ObjectId(grant.org)
    # Require scalar ownership even for malformed records with array-valued keys.
    owned = {"organizationId": org, "$expr": {"$eq": ["$organizationId", org]}}
    active_checks = [owned["$expr"], {"$eq": ["$status", "active"]}]
    active = {**owned, "status": "active", "$expr": {"$and": active_checks}}
    stock = {"_id": 0, **dict.fromkeys(Stock.model_fields, 1)}
    order = [("sku", 1), ("_id", 1)]

    def result(rows, status="ok", **window):
        return Result(tool=call.tool, retrieved_at=datetime.now(UTC), status=status,
                      rows=tuple(rows), **window)

    if isinstance(grant, DocumentStockClaims):
        if refs is None or len(refs.items) > MAX_ITEMS:
            raise ValueError("Missing document evidence")
        keys = {
            "sku": list(dict.fromkeys(item.sku for item in refs.items if item.sku)),
            "name": list(dict.fromkeys(item.name for item in refs.items if not item.sku)),
        }
        found = {}
        for field, values in keys.items():
            for batch in batched(values, 16):
                if time.time() >= grant.exp:
                    raise HTTPException(401)
                query = {**active, field: {"$in": list(batch)}}
                # Use the binary SKU index. Name equality is case-insensitive, never fuzzy.
                options = {"collation": {"locale": "en", "strength": 2}} if field == "name" else {}
                docs = await _find(db.products, query, stock, order, 33, **options)
                if len(docs) > 32:
                    return result([], "partial")
                for doc in docs:
                    try:
                        row = _validate(Stock, doc)
                    except ValidationError:
                        return result([], "partial")
                    if row.sku in found and (field == "sku" or found[row.sku] != row):
                        return result([], "partial")
                    found[row.sku] = row
        return result(found.values())

    if isinstance(call, SummaryCall):
        projection = {"_id": 0, "currentStock": 1, "minimumStock": 1}
        docs = await _find(db.products, active, projection, order, SUMMARY_LIMIT + 1)
        if len(docs) > SUMMARY_LIMIT:
            # A partial sum could be mistaken for a workspace total.
            return result([], "partial")
        # Every active row contributes to a total. Never drop invalid counts.
        counts = [_validate(Counts, doc) for doc in docs]
        return result([Summary(
            activeProducts=len(counts),
            lowStockProducts=sum(row.currentStock <= row.minimumStock for row in counts),
            outOfStockProducts=sum(row.currentStock == 0 for row in counts),
            totalUnits=sum(row.currentStock for row in counts),
        )])

    if isinstance(call, LowStockCall):
        query = {**active, "$expr": {"$and": [
            *active_checks, {"$lte": ["$currentStock", "$minimumStock"]},
        ]}}
        docs = await _find(db.products, query, stock, order, call.limit + 1)
        rows = []
        for doc in docs:
            try:
                rows.append(_validate(Stock, doc))
            except ValidationError:
                continue
        if docs and not rows:
            raise ValueError("No valid low stock rows")
        incomplete = len(docs) > call.limit or len(rows) != len(docs)
        return result(rows[:call.limit], "partial" if incomplete else "ok")

    projection = stock
    if isinstance(call, DetailsCall):
        projection = {**stock, "brand": 1, "maximumStock": 1}
    if isinstance(call, MovementsCall):
        projection = {"_id": 1, "sku": 1}
    docs = await _find(db.products, {**active, "sku": call.sku}, projection, order, 2)
    if not docs:
        return result([], "not_found")
    if len(docs) != 1 or docs[0].get("sku") != call.sku:
        raise ValueError("Ambiguous product")
    if isinstance(call, (StockCall, DetailsCall)):
        return result([_validate(Details if isinstance(call, DetailsCall) else Stock, docs[0])])

    product_id = docs[0]["_id"]
    if not isinstance(product_id, ObjectId):
        raise ValueError("Invalid product")
    if time.time() >= grant.exp:
        raise HTTPException(401)
    # Match BSON date precision so the reported half-open interval is exact.
    now = datetime.now(UTC)
    end = now.replace(microsecond=(now.microsecond // 1000) * 1000)
    start = end - timedelta(days=call.days)
    query = {
        **owned, "productId": product_id,
        "$expr": {"$and": [owned["$expr"], {"$eq": ["$productId", product_id]}]},
        "timestamp": {"$gte": start, "$lt": end},
    }
    docs = await _find(db.inventorymovements, query,
                       {"_id": 0, **dict.fromkeys(Movement.model_fields, 1)},
                       [("timestamp", -1), ("_id", -1)], call.limit + 1)
    rows = []
    for doc in docs[:call.limit]:
        row = _validate(Movement, doc)
        # PyMongo's default datetime decoding is naive UTC.
        if row.timestamp.tzinfo is None:
            row = row.model_copy(update={"timestamp": row.timestamp.replace(tzinfo=UTC)})
        rows.append(row)
    return result(rows, "partial" if len(docs) > call.limit else "ok",
                  window_start=start, window_end=end)

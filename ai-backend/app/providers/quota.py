"""Rolling application budgets shared across workers in the security database."""

import asyncio
from contextlib import contextmanager
from contextvars import ContextVar
from uuid import uuid4

from pymongo import ReturnDocument

from .contracts import RateLimited

_context = ContextVar("provider_quota", default=None)


@contextmanager
def quota_scope(store, demo, hints=None):
    token = _context.set((store, demo, asyncio.get_running_loop(), hints))
    try:
        yield
    finally:
        _context.reset(token)


async def reserve(store, kind, demo, rpm, daily, inputs=1):
    """One atomic document per provider operation. Count attempts including retries."""
    demo_minute, demo_day = (8, 300) if kind == "generation" else (45, 650)
    marker = uuid4().hex

    def recent(ms, demo_only=False):
        condition = {"$gt": ["$$event.at", {"$subtract": ["$$NOW", ms]}]}
        if demo_only:
            condition = {"$and": [condition, "$$event.demo"]}
        return {"$filter": {"input": {"$ifNull": ["$events", []]}, "as": "event", "cond": condition}}

    # Compute the wait from the same atomic clock and event set as admission.
    def wait(ms, limit, demo_only=False):
        return {"$let": {"vars": {"window": recent(ms, demo_only)}, "in": {
            "$cond": [{"$lt": [{"$size": "$$window"}, limit]}, 0,
                      {"$subtract": [{"$add": [{"$arrayElemAt": ["$$window.at", -limit]}, ms]}, "$$NOW"]}]
        }}}

    waits = [wait(60000, rpm), wait(86400000, daily)]
    if demo:
        waits += [wait(60000, demo_minute, True), wait(86400000, demo_day, True)]
    row = await store.find_one_and_update(
        {"_id": "provider/" + kind},
        [{"$set": {"events": recent(86400000)}},
         {"$set": {"waitMs": {"$max": waits}}},
         {"$set": {"permit": {"$cond": [{"$eq": ["$waitMs", 0]}, marker, None]}}},
         {"$set": {"events": {"$cond": ["$permit", {"$concatArrays": [
             "$events", [{"at": "$$NOW", "demo": demo, "inputs": inputs}]]}, "$events"]}}}],
        projection={"permit": 1, "waitMs": 1}, upsert=True, return_document=ReturnDocument.AFTER)
    if row["permit"] != marker:
        ctx = _context.get()
        if ctx and ctx[3] is not None and row.get("waitMs"):
            ctx[3]["Retry-After"] = str((row["waitMs"] + 999) // 1000)
        raise RateLimited("rate_limited")


async def generation(budget):
    ctx = _context.get()
    if ctx and ctx[0] is not None:
        # Check a provider cooldown before consuming a shared permit. The shared ledger
        # is authoritative, so a second local admission cannot reject a reserved call.
        budget.check()
        await reserve(ctx[0], "generation", ctx[1], budget.minute, budget.day)
        return
    budget.admit()


def embedding(inputs=1):
    # Dense search runs off the event loop via asyncio.to_thread.
    ctx = _context.get()
    if ctx and ctx[0] is not None:
        call = reserve(ctx[0], "embedding", ctx[1], 80, 900, inputs)
        future = asyncio.run_coroutine_threadsafe(call, ctx[2])
        try:
            future.result(timeout=5)
        except TimeoutError:
            future.cancel()
            raise

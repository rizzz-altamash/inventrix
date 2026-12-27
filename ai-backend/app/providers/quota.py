"""Rolling application budgets shared across workers in the security database."""

import asyncio
from contextlib import contextmanager
from contextvars import ContextVar
from uuid import uuid4

from pymongo import ReturnDocument

from .contracts import RateLimited

_context = ContextVar("provider_quota", default=None)


@contextmanager
def quota_scope(store, demo):
    token = _context.set((store, demo, asyncio.get_running_loop()))
    try:
        yield
    finally:
        _context.reset(token)


async def reserve(store, kind, demo, rpm, daily):
    """One atomic document per provider operation. Count attempts including retries."""
    demo_minute, demo_day = (8, 300) if kind == "generation" else (45, 650)
    marker = uuid4().hex

    def recent(ms, demo_only=False):
        condition = {"$gt": ["$$event.at", {"$subtract": ["$$NOW", ms]}]}
        if demo_only:
            condition = {"$and": [condition, "$$event.demo"]}
        return {"$filter": {"input": {"$ifNull": ["$events", []]}, "as": "event", "cond": condition}}

    conditions = [{"$lt": [{"$size": "$events"}, daily]},
                  {"$lt": [{"$size": recent(60000)}, rpm]}]
    if demo:
        conditions.extend([{"$lt": [{"$size": recent(86400000, True)}, demo_day]},
                           {"$lt": [{"$size": recent(60000, True)}, demo_minute]}])
    row = await store.find_one_and_update(
        {"_id": "provider/" + kind},
        [{"$set": {"events": recent(86400000)}},
         {"$set": {"permit": {"$cond": [{"$and": conditions}, marker, None]}}},
         {"$set": {"events": {"$cond": ["$permit", {"$concatArrays": [
             "$events", [{"at": "$$NOW", "demo": demo}]]}, "$events"]}}}],
        projection={"permit": 1}, upsert=True, return_document=ReturnDocument.AFTER)
    if row["permit"] != marker:
        raise RateLimited("rate_limited")


async def generation(budget):
    ctx = _context.get()
    if ctx and ctx[0] is not None:
        await reserve(ctx[0], "generation", ctx[1], budget.minute, budget.day)
    budget.admit()


def embedding():
    # Dense search runs off the event loop via asyncio.to_thread.
    ctx = _context.get()
    if ctx and ctx[0] is not None:
        future = asyncio.run_coroutine_threadsafe(reserve(ctx[0], "embedding", ctx[1], 80, 900), ctx[2])
        try:
            future.result(timeout=5)
        except TimeoutError:
            future.cancel()
            raise

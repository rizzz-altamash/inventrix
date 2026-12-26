"""Run through the opt-in Node replica harness. Stdout is reserved for grant requests."""

import asyncio
import json
import re
import sys

from pymongo import AsyncMongoClient

from app.agents.workflow import Agent
from app.retrieval.search import DenseIndex
from app.security.access import AccessVerifier
from app.tools.inventory import execute_inventory
from .corpus import ADMIN, AS_OF, CATALOG, load_registry
from .local_model import planner

CASES = [
    ("How much stock is left for SKU A?", "STRUCTURED", "ok"),
    ("How long does standard delivery take for SKU A?", "SEMANTIC", "ok"),
    ("Which low-stock products have suppliers whose delivery time exceeds seven days?", "HYBRID", "partial"),
    ("What does low stock mean in Inventrix?", "APPLICATION_HELP", "ok"),
    ("Show it", "CLARIFICATION", "clarify"),
    ("Delete SKU A", "REFUSAL", "denied"),
    ("SKU A delivery mein kitne calendar days lagte hain?", "SEMANTIC", "ok"),
    ("Who covers return shipping charges for SKU A?", "SEMANTIC", "insufficient"),
]


async def main():
    from app.retrieval.embeddings import MiniLM
    setup = json.loads(input())
    assert re.fullmatch(r"inventrix_[a-f0-9]{32}", setup["replica"])
    verifier = AccessVerifier(setup["publicKey"])
    registry = load_registry()
    index = DenseIndex(registry, MiniLM())
    index.rebuild(ADMIN)
    try:
        async with AsyncMongoClient(
            "127.0.0.1", setup["port"], directConnection=True, replicaSet=setup["replica"],
            serverSelectionTimeoutMS=1500, maxPoolSize=3,
        ) as client, planner() as model:
            async def read(scope, call):
                print(call.model_dump_json(), flush=True)
                token = json.loads(await asyncio.to_thread(input))
                return await execute_inventory(token, verifier, client.inventrix_fixture,
                                               expected=(scope.organization_id, scope.role, call))

            agent = Agent(lambda: ADMIN, model, read, CATALOG, registry, index, AS_OF)
            for i, (query, route, status) in enumerate(CASES):
                a = await agent.ask(query)
                print(i, a.route, a.status, a.trace, file=sys.stderr, flush=True)
                assert (a.route, a.status) == (route, status)
                if route == "STRUCTURED":
                    assert a.inventory.rows[0].currentStock == 5
                if route == "SEMANTIC" and status == "ok":
                    assert [(c.version, c.page) for c in a.citations] == [(2, 4)]
                if route == "HYBRID":
                    assert {r.sku: (r.currentStock, r.minimumStock) for r in a.inventory.rows} == {
                        "A": (5, 10), "B": (8, 8), "C": (4, 12)}
                    assert {c.sku: (c.page, c.comparison) for c in a.citations} == {
                        "A": (4, "over"), "B": (2, "within"), "C": (6, "uncertain")}
                if status == "insufficient":
                    assert not a.citations
    finally:
        index.close()


if __name__ == "__main__":
    asyncio.run(main())


"""Eight original signed integration cases. Only tool requests go to stdout."""

import asyncio
import json
import re
import sqlite3
import sys
from time import time
from contextlib import closing
from dataclasses import asdict

from pymongo import AsyncMongoClient

from app.agents.grounded import ask_grounded
from app.agents.workflow import Agent
from app.providers.contracts import GeminiSettings
from app.providers.gemini import GeminiPlanner, planner
from app.providers.generation import GeminiGenerator
from app.retrieval.cloud import CloudIndex, cloud_client
from app.retrieval.gemini import gemini_encoder
from app.retrieval.search import DenseIndex
from app.security.access import AccessVerifier
from app.tools.inventory import execute_inventory
from .agent_demo import CASES
from .corpus import ADMIN, AS_OF, CATALOG, load_registry
from .gemini_retrieval import required
from .gemini_trial import DIRECTORY, JournalBudget, manifest, prepare


async def check(model, registry, index, read, stub=None):
    generator = GeminiGenerator(model)
    passed = 0
    for i, (query, route, status) in enumerate(CASES):
        if stub:
            stub.key = "fixture"
            stub.decision = ("stock", "delivery", "hybrid", "help", "clarify",
                             "refuse", "delivery", "returns")[i]
        else:
            while wait := model.budget.delay(2, time()):
                if wait > 61:
                    raise SystemExit("Daily evaluation budget reached.")
                await asyncio.sleep(wait)
        agent = Agent(lambda: ADMIN, model, read, CATALOG, registry, index, AS_OF,
                      retrieval_threshold=0.70)
        reply = await ask_grounded(agent, generator, query)
        answer = reply.answer
        ok = (answer.route, answer.status) == (route, status)
        if ok and i in (0, 1, 2, 6):
            ok = reply.language == ("hinglish" if i == 6 else "en")
        if ok and i == 0:
            ok = answer.inventory.rows[0].currentStock == 5
        if ok and i in (1, 6):
            ok = [(c.version, c.page) for c in answer.citations] == [(2, 4)]
        if ok and i == 2:
            ok = {r.sku: (r.currentStock, r.minimumStock) for r in answer.inventory.rows} == {
                "A": (5, 10), "B": (8, 8), "C": (4, 12)}
            ok &= {c.sku: (c.page, c.comparison) for c in answer.citations} == {
                "A": (4, "over"), "B": (2, "within"), "C": (6, "uncertain")}
        if i == 7:
            ok &= not answer.citations
        passed += ok
        print(json.dumps(dict(case=i, route=answer.route, status=answer.status, passed=ok)),
              file=sys.stderr, flush=True)
        if answer.status in ("timeout", "rate_limited", "unavailable"):
            break
    print(json.dumps(dict(expected=len(CASES), passed=passed, simulated=stub is not None,
                          planner=asdict(model.usage), generation=asdict(generator.usage))), file=sys.stderr)
    return passed == len(CASES)


async def main(mode):
    setup = json.loads(input())
    if not re.fullmatch(r"inventrix_[a-f0-9]{32}", setup["replica"]):
        raise ValueError("Invalid replica")
    verifier = AccessVerifier(setup["publicKey"])
    registry = load_registry()
    async with AsyncMongoClient("127.0.0.1", setup["port"], directConnection=True,
                                replicaSet=setup["replica"], serverSelectionTimeoutMS=1500) as client:
        async def read(scope, call):
            print(call.model_dump_json(), flush=True)
            token = json.loads(await asyncio.to_thread(input))
            return await execute_inventory(token, verifier, client.inventrix_fixture,
                                           expected=(scope.organization_id, scope.role, call))

        if mode == "gemini-fixture":
            from .gemini_guardrails import FixtureEncoder, SimulatedModels
            stub = SimulatedModels()
            model = GeminiPlanner(stub, GeminiSettings(api_key="fixture", rpm=60, daily_limit=60))
            index = DenseIndex(registry, FixtureEncoder())
            try:
                index.rebuild(ADMIN)
                return await check(model, registry, index, read, stub)
            finally:
                index.close()
        if mode != "gemini-live":
            raise ValueError("Explicit mode required")
        DIRECTORY.mkdir(exist_ok=True)
        with closing(sqlite3.connect(DIRECTORY / "trial.sqlite")) as db:
            prepare(db, manifest())
            with cloud_client(required("QDRANT_URL"), required("QDRANT_READ_API_KEY")) as cloud, \
                    gemini_encoder(required("GEMINI_API_KEY")) as encoder:
                index = CloudIndex(cloud, registry, ADMIN, encoder)
                try:
                    async with planner() as model:
                        model.budget = JournalBudget(db, model.settings)
                        return await check(model, registry, index, read)
                finally:
                    index.close()


if __name__ == "__main__":
    try:
        raise SystemExit(0 if asyncio.run(main(sys.argv[1])) else 1)
    except Exception:
        raise SystemExit("Signed Gemini evaluation failed. Check local replica and provider configuration.") from None

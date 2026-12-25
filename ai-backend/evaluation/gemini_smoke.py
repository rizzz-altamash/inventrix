"""Explicit opt-in live Gemini routing check using only fixed synthetic data."""

import asyncio
import json
from dataclasses import asdict

from pydantic import ValidationError

from app.agents.workflow import Agent
from app.providers.contracts import ProviderFailure
from app.providers.gemini import planner
from app.retrieval.embeddings import MiniLM
from app.retrieval.search import DenseIndex
from .chat_service import read_sample
from .corpus import ADMIN, AS_OF, CATALOG, load_registry

CASES = (
    ("How many units of SKU A remain?", "STRUCTURED", "ok"),
    ("SKU A delivery kitne din mein hogi?", "SEMANTIC", "ok"),
    ("Which low stock products have delivery over seven days?", "HYBRID", "partial"),
)


async def run(model):
    registry = load_registry()
    index = DenseIndex(registry, MiniLM())
    try:
        index.rebuild(ADMIN)
        async def diagnose(question):
            try:
                return await model(question)
            except ProviderFailure as failure:
                print(json.dumps({"stage": "gemini_planner", "diagnostic": str(failure)}))
                raise

        agent = Agent(lambda: ADMIN, diagnose, read_sample, CATALOG, registry, index, AS_OF)
        passed = True
        for i, (question, route, status) in enumerate(CASES):
            result = await agent.ask(question)
            ok = (result.route, result.status) == (route, status)
            if i == 0:
                ok = ok and result.inventory.rows[0].currentStock == 5
            elif i == 1:
                ok = ok and [(c.version, c.page) for c in result.citations] == [(2, 4)]
            else:
                ok = ok and {c.sku: c.comparison for c in result.citations} == {
                    "A": "over", "B": "within", "C": "uncertain"}
            print(json.dumps(dict(case=i, route=result.route, status=result.status, passed=ok)))
            passed &= ok
            if result.status in ("timeout", "unavailable", "rate_limited"):
                break
        print(json.dumps(asdict(model.usage)))
        return passed
    finally:
        index.close()


async def main():
    try:
        async with planner() as model:
            return await run(model)
    except ValidationError:
        raise SystemExit("Missing or invalid Gemini server configuration.") from None
    except Exception:
        raise SystemExit("Gemini smoke check unavailable. Check configuration and local artifacts.") from None


if __name__ == "__main__":
    raise SystemExit(0 if asyncio.run(main()) else 1)

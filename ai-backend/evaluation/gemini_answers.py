"""Opt-in end-to-end synthetic smoke check using read-only retrieval."""

import argparse
import asyncio
import json
import os
from dataclasses import asdict

from pydantic import ValidationError
from qdrant_client.http.exceptions import UnexpectedResponse

from app.agents.grounded import ask_grounded
from app.agents.workflow import Agent
from app.providers.contracts import ProviderFailure
from app.providers.gemini import planner
from app.providers.generation import GeminiGenerator
from app.retrieval.cloud import COLLECTION, CloudIndex, cloud_client
from app.retrieval.gemini import MODEL, gemini_encoder
from .chat_service import read_sample
from .corpus import ADMIN, AS_OF, CATALOG, load_registry
from .gemini_retrieval import required
from .gemini_smoke import CASES


async def run(model, registry, index):
    generator = GeminiGenerator(model)

    async def plan(question):
        try:
            return await model(question)
        except ProviderFailure as exc:
            print(json.dumps({"stage": "planner", "diagnostic": str(exc)}))
            raise

    agent = Agent(lambda: ADMIN, plan, read_sample, CATALOG, registry, index,
                  AS_OF, retrieval_threshold=0.70)
    passed = True
    for i, (question, route, status) in enumerate(CASES):
        if i and len(model.budget.times) >= model.settings.rpm - 1:
            print(json.dumps({"stage": "budget_wait", "seconds": 61}), flush=True)
            await asyncio.sleep(61)
        reply = await ask_grounded(agent, generator, question)
        answer = reply.answer
        ok = (answer.route, answer.status, reply.language) == (
            route, status, "hinglish" if i == 1 else "en")
        if i == 0:
            ok = ok and answer.inventory.rows[0].currentStock == 5 and "5 units" in reply.text
        elif i == 1:
            ok = ok and [(c.version, c.page) for c in answer.citations] == [(2, 4)]
        else:
            ok = ok and {c.sku: c.comparison for c in answer.citations} == {
                "A": "over", "B": "within", "C": "uncertain"}
        print(json.dumps(dict(case=i, route=answer.route, status=answer.status,
                              language=reply.language, diagnostic=reply.diagnostic,
                              text=reply.text if reply.language else None, passed=ok)), flush=True)
        passed &= ok
        if answer.status in ("timeout", "unavailable", "rate_limited", "denied"):
            break
    print(json.dumps({"planner": asdict(model.usage), "generation": asdict(generator.usage)}))
    return passed


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", nargs="?", default="answers", choices=("answers", "guardrails"))
    args = parser.parse_args()
    check = run
    if args.mode == "guardrails":
        from .gemini_guardrails import live
        check = live
    if os.getenv("QDRANT_INGEST_API_KEY"):
        raise SystemExit("Remove ingestion credentials before testing.")
    if os.getenv("GEMINI_EMBEDDING_MODEL", MODEL) != MODEL or os.getenv("QDRANT_COLLECTION", COLLECTION) != COLLECTION:
        raise SystemExit("Unexpected model or collection.")
    registry = load_registry()
    try:
        with cloud_client(required("QDRANT_URL"), required("QDRANT_READ_API_KEY")) as client, \
                gemini_encoder(required("GEMINI_API_KEY")) as encoder:
            index = CloudIndex(client, registry, ADMIN, encoder)
            try:
                async with planner() as model:
                    passed = await check(model, registry, index)
                print(json.dumps({"embedding_requests": encoder.requests, "inputs": encoder.inputs,
                                  "metered_responses": encoder.metered_responses,
                                  "reported_tokens": encoder.tokens if encoder.metered_responses else None}))
                return passed
            finally:
                index.close()
    except UnexpectedResponse as error:
        raise SystemExit(f"Qdrant HTTP {error.status_code}") from None
    except ValidationError:
        raise SystemExit("Check server configuration.") from None
    except Exception:
        raise SystemExit("Check the cloud connection and verified synthetic collection.") from None


if __name__ == "__main__":
    raise SystemExit(0 if asyncio.run(main()) else 1)

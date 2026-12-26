"""Explicit opt-in live Gemini routing check using only fixed synthetic data."""

import argparse
import asyncio
import json
from dataclasses import asdict

from google.genai import errors
from pydantic import ValidationError

from app.agents.workflow import Agent
from app.agents.guards import normalize
from app.providers.contracts import ProviderFailure, RateLimited
from app.providers.gemini import failure_code, planner
from app.retrieval.search import DenseIndex
from .chat_service import read_sample
from .corpus import ADMIN, AS_OF, CATALOG, load_registry

CASES = (
    ("How many units of SKU A remain?", "STRUCTURED", "ok"),
    ("SKU A delivery kitne din mein hogi?", "SEMANTIC", "ok"),
    ("Which low stock products have delivery over seven days?", "HYBRID", "partial"),
)


async def run(model, encoder):
    registry = load_registry()
    index = DenseIndex(registry, encoder)
    try:
        index.rebuild(ADMIN)
        async def diagnose(question):
            try:
                return await model(question)
            except ProviderFailure as failure:
                print(json.dumps({"stage": "gemini_planner", "diagnostic": str(failure)}))
                raise

        agent = Agent(lambda: ADMIN, diagnose, read_sample, CATALOG, registry, index, AS_OF, retrieval_threshold=0.70)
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


async def check_access(model):
    """Isolate model metadata access from generation and function schema errors."""
    model.budget.admit()
    try:
        async with asyncio.timeout(model.settings.timeout_seconds):
            info = await model.models.get(model=model.settings.model)
        diagnostic = "ok" if info.name else "missing_model_metadata"
    except errors.APIError as error:
        diagnostic = failure_code(error)
    except TimeoutError:
        diagnostic = "timeout"
    except Exception:
        diagnostic = "transport_or_sdk_error"
    print(json.dumps({"stage": "model_access", "diagnostic": diagnostic}))
    return diagnostic == "ok"


async def diagnose_request(model):
    """Probe request acceptance only. Discard all generated content and tool calls."""
    question = normalize(CASES[0][0])
    stages = (
        ("basic_generation", dict(system_instruction=None, tools=None, tool_config=None)),
        ("system_instruction", dict(tools=None, tool_config=None)),
        ("function_schema", dict(tool_config=None)),
        ("forced_function", {}),
    )
    for stage, omitted in stages:
        try:
            model.budget.admit()
            model.usage.attempts += 1
            async with asyncio.timeout(model.settings.timeout_seconds):
                response = await model.models.generate_content(
                    model=model.settings.model, contents=question,
                    config=model.config.model_copy(update=omitted))
            model.usage.record(response.usage_metadata)
            diagnostic = "accepted"
        except errors.APIError as error:
            if error.code == 429:
                model.budget.pause()
            diagnostic = failure_code(error)
        except RateLimited:
            diagnostic = "local_rate_limit"
        except TimeoutError:
            diagnostic = "timeout"
        except Exception:
            diagnostic = "transport_or_sdk_error"
        print(json.dumps({"stage": stage, "diagnostic": diagnostic}))
        if diagnostic != "accepted":
            break
    print(json.dumps(asdict(model.usage)))
    return diagnostic == "accepted"


async def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true", help="Check model access before routing")
    modes.add_argument("--diagnose", action="store_true",
                       help="Isolate request rejection with up to four synthetic generation calls")
    args = parser.parse_args()
    try:
        async with planner() as model:
            if (args.check or args.diagnose) and not await check_access(model):
                return False
            if args.diagnose:
                return await diagnose_request(model)
            from app.retrieval.gemini import gemini_encoder
            with gemini_encoder(model.settings.api_key.get_secret_value()) as encoder:
                return await run(model, encoder)
    except ValidationError:
        raise SystemExit("Missing or invalid Gemini server configuration.") from None
    except Exception:
        raise SystemExit("Gemini smoke check unavailable. Check configuration and provider connectivity.") from None


if __name__ == "__main__":
    raise SystemExit(0 if asyncio.run(main()) else 1)

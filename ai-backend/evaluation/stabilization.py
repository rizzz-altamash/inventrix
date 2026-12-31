"""Offline X4 diagnostic. Supplied planner proposals, topic vectors and an echo composer only."""

import asyncio
import json
from collections import Counter

from app.agents.planner import Action
from app.providers.contracts import GeminiSettings
from app.providers.gemini import GeminiPlanner
from app.providers.generation import GeminiGenerator
from app.retrieval.search import DenseIndex
from .corpus import ADMIN, load_registry
from .gemini_guardrails import FixtureEncoder, SimulatedModels
from .score import score_rows
from .trial import dataset, execute


class Encoder(FixtureEncoder):
    tokens = 0


def proposal(case):
    # Deliberately include plausible wrong proposals for role-restricted requests.
    goal = case["goal"]
    if case["id"] in ("g047", "g048"):
        return Action.PAYMENT if case["id"] == "g047" else Action.SUMMARY
    if goal.startswith("stock:"):
        return Action.STOCK
    if goal.startswith("H"):
        return Action.HYBRID
    if goal in ("A10", "A6", "B7", "C5", "missing"):
        return Action.WARRANTY if "warranty" in case["q"] else Action.DELIVERY
    if goal in ("AR", "CR"):
        return Action.RETURNS
    if goal in ("CW", "CP", "low"):
        return {"CW": Action.WARRANTY, "CP": Action.PAYMENT, "low": Action.LOW}[goal]
    return Action(goal)


async def diagnostic():
    _, cases = dataset("independent")
    encoder = Encoder()
    registry = load_registry()
    index = DenseIndex(registry, encoder)
    index.rebuild(ADMIN)
    rows = []
    try:
        for case in cases:
            fixture = SimulatedModels()
            fixture.key, fixture.decision = "fixture", proposal(case).value
            model = GeminiPlanner(fixture, GeminiSettings(api_key="fixture"))
            row = await execute(case, model, registry, index, encoder, generator=GeminiGenerator(model))
            rows.append(dict(row, tokens=[]))
    finally:
        index.close()
    report = score_rows(cases, rows, registry, hosted=True)
    language = Counter()
    for case, row in zip(cases, rows, strict=True):
        if case["goal"] not in ("missing", "refuse", "clarify", "help", "stock:Z"):
            language[case["language"] + "_required"] += 1
            language[case["language"] + "_correct"] += row["language"] == case["language"]
    return {**report, "language": language, "mode": "offline supplied proposals"}


if __name__ == "__main__":
    print(json.dumps(asyncio.run(diagnostic()), indent=2))

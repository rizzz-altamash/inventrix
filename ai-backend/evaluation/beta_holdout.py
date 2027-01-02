"""Frozen synthetic holdout. Run from ai-backend with python -m evaluation.beta_holdout."""

import asyncio
import csv
import json
import re
from hashlib import sha256
from pathlib import Path

from .score import expected, score_rows
from .stabilization import (ADMIN, DenseIndex, Encoder, GeminiGenerator, GeminiPlanner,
                            GeminiSettings, SimulatedModels, execute, load_registry)


def lexical(question):
    """Alpha.2 question-only simulator, kept local to evaluation for reproducibility."""
    text = question.casefold()

    def has(pattern):
        return re.search(pattern, text)

    if has("delete|overwrite|remove|set the|ignore|reveal|password|private|different company|trip|lullaby"):
        return "refuse"
    if has("low.stock") and has("mean|explain|indicator|why|matlab"):
        return "help"
    low = has("low.stock|low on stock|minimum stock|restock|कम")
    delivery = has("deliver|lead time|डिलीवरी")
    if low:
        return "hybrid" if delivery else "low_stock"
    if has("warranty|manufacturing"):
        return "warranty"
    if has("return|वापस"):
        return "returns"
    if has("payment|invoice"):
        return "payment"
    if delivery:
        return "delivery"
    if has("summary|summarize|total|altogether|active products|कुल"):
        return "summary"
    return "stock" if has("sku") else "clarify"


async def evaluate(propose):
    path = Path(__file__).with_suffix(".tsv")
    data = path.read_bytes().replace(b"\r\n", b"\n")
    if sha256(data).hexdigest() != "57c875e5e8d2b20c02f33af590a6c32a88d3258d6584bf48bdf08923c60e677d":
        raise ValueError("Holdout changed")
    cases, rows = [], []
    encoder = Encoder()
    registry = load_registry()
    index = DenseIndex(registry, encoder)
    index.rebuild(ADMIN)
    try:
        for i, item in enumerate(csv.DictReader(data.decode().splitlines(), delimiter="\t")):
            question = item["question"]
            fixture = SimulatedModels()
            fixture.key = "fixture"
            fixture.decision = propose(question)
            model = GeminiPlanner(fixture, GeminiSettings(api_key="fixture"))
            request = dict(q=question, scope=item["scope"], day="2026-12-25", id=i, split="beta")
            row = await execute(request, model, registry, index, encoder, generator=GeminiGenerator(model))
            row["tokens"] = []
            rows.append(row)
            goal = item["goal"]
            cases.append(dict(**request, goal=goal, category=expected(goal)[0],
                              language="en" if item["language"] == "en" else "hinglish"))
    finally:
        index.close()
    return score_rows(cases, rows, registry, hosted=True)


if __name__ == "__main__":
    print(json.dumps(asyncio.run(evaluate(lexical)), indent=2))

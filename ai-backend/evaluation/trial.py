"""Grounded Gemini trials over isolated synthetic snapshots."""

import json
from datetime import UTC, date, datetime
from pathlib import Path
from time import perf_counter

from app.agents.workflow import Agent
from app.agents.grounded import ask_grounded
from app.tools.contracts import LowStockCall, Result
from .chat_service import STOCK, read_sample
from .corpus import ADMIN, CATALOG, label, load_registry

HERE = Path(__file__).parent
SUITE = HERE / "suite.json"
CASES = json.loads(SUITE.read_bytes())


def dataset(split):
    path = HERE / f"{split}.json" if split in ("fresh", "independent") else SUITE
    if split == "independent":
        path = HERE / "independent.v2.json"
    return path, [case for case in json.loads(path.read_bytes()) if case["split"] == split]


class MeasuredIndex:
    def __init__(self, index):
        self.index = index
        self.searches = []

    def search(self, scope, query, *, threshold):
        hits = self.index.search(scope, query, threshold=threshold)
        self.searches.append([query.sku, [label(h.evidence) for h in hits]])
        return hits


async def execute(case, plan, registry, index, encoder, *, generator):
    role = case["scope"]
    scope = ADMIN.model_copy(update={
        "organization_id": "f" * 24 if role == "foreign" else ADMIN.organization_id,
        "role": "staff" if role == "staff" else "admin",
        "document_ids": frozenset() if role in ("restricted", "staff") else ADMIN.document_ids,
    })
    day = date.fromisoformat(case["day"])
    measured = MeasuredIndex(index)
    calls = []
    decision = []

    async def classify(question):
        action = await plan(question)
        decision.append(action.value)
        return action

    async def read(current, call):
        calls.append(call.model_dump())
        if current != scope or role == "foreign":
            raise PermissionError
        if case["split"] in ("dev", "hold") and case["category"] == "hybrid" and isinstance(call, LowStockCall):
            rows = STOCK[:1] if case["split"] == "dev" else STOCK[1:]
            return Result(tool=call.tool, rows=rows, status="ok",
                          retrieved_at=datetime.combine(day, datetime.min.time(), UTC))
        return await read_sample(current, call)

    agent = Agent(lambda: scope, classify, read, CATALOG, registry, measured, day,
                  retrieval_threshold=0.70)
    before = encoder.tokens
    start = perf_counter()
    reply = await ask_grounded(agent, generator, case["q"])
    answer = reply.answer
    elapsed = round((perf_counter() - start) * 1000, 2)
    return dict(id=case["id"], ms=elapsed, action=decision, route=answer.route, status=answer.status,
                calls=calls, searches=measured.searches, retries=answer.trace.count("refine"),
                embedding=encoder.tokens - before, text=answer.text,
                rows=[r.model_dump() for r in answer.inventory.rows] if answer.inventory else [],
                display=reply.text, language=reply.language, diagnostic=reply.diagnostic,
                citations=[[c.sku, c.document_id, c.version, c.page, c.comparison, c.quote]
                           for c in answer.citations])

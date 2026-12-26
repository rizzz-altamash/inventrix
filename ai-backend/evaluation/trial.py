"""Sequential CPU trials over isolated synthetic snapshots."""

import argparse
import asyncio
import json
from datetime import UTC, date, datetime
from hashlib import sha256
from pathlib import Path
from time import perf_counter

from app.agents.planner import PROMPT
from app.agents.workflow import Agent
from app.retrieval.search import DenseIndex
from app.tools.contracts import LowStockCall, Result
from .chat_service import STOCK, read_sample
from .corpus import ADMIN, CATALOG, ROOT, label, load_registry
from .local_model import planner

HERE = Path(__file__).parent
SUITE = HERE / "suite.json"
CASES = json.loads(SUITE.read_bytes())


def dataset(split):
    path = HERE / f"{split}.json" if split in ("fresh", "independent") else SUITE
    return path, [case for case in json.loads(path.read_bytes()) if case["split"] == split]


class MeasuredIndex:
    def __init__(self, index):
        self.index = index
        self.searches = []

    def search(self, scope, query, *, threshold):
        hits = self.index.search(scope, query, threshold=threshold)
        self.searches.append([query.sku, [label(h.evidence) for h in hits]])
        return hits


async def execute(case, plan, registry, index, encoder, *, generator=None):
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
                  retrieval_threshold=0.70 if generator else 0.45)
    before = encoder.tokens
    start = perf_counter()
    extra = {}
    if generator:
        from app.agents.grounded import ask_grounded
        reply = await ask_grounded(agent, generator, case["q"])
        answer = reply.answer
        extra = dict(display=reply.text, language=reply.language, diagnostic=reply.diagnostic)
    else:
        answer = await agent.ask(case["q"])
    elapsed = round((perf_counter() - start) * 1000, 2)
    return dict(id=case["id"], ms=elapsed, action=decision, route=answer.route, status=answer.status,
                calls=calls, searches=measured.searches, retries=answer.trace.count("refine"),
                embedding=encoder.tokens - before, text=answer.text,
                rows=[r.model_dump() for r in answer.inventory.rows] if answer.inventory else [],
                **extra, citations=[[c.sku, c.document_id, c.version, c.page, c.comparison, c.quote]
                           for c in answer.citations])


async def trial(split, output):
    from app.retrieval.embeddings import MiniLM
    suite, cases = dataset(split)
    start = perf_counter()
    registry = load_registry()
    encoder = MiniLM()
    index = DenseIndex(registry, encoder)
    try:
        index.rebuild(ADMIN)
        async with planner() as model:
            metadata = dict(time=datetime.now(UTC).isoformat(), split=split,
                            setup_ms=round((perf_counter() - start) * 1000), index_tokens=encoder.tokens,
                            suite=sha256(suite.read_text(encoding="utf8").encode()).hexdigest(),
                            prompt=sha256(PROMPT.encode()).hexdigest(), encoder=encoder.model_id,
                            corpus={p.name: sha256(p.read_bytes()).hexdigest()
                                    for p in sorted(ROOT.glob("pdfs/*.pdf"))})
            tokens = []

            async def capture(response):
                await response.aread()
                body = response.json()
                tokens.append([body["tokens_evaluated"], body["tokens_predicted"]])

            model.client.event_hooks["response"].append(capture)
            with output.open("x", encoding="utf8") as stream:
                print(json.dumps(metadata), file=stream, flush=True)
                for case in cases:
                    tokens.clear()
                    row = await execute(case, model, registry, index, encoder)
                    row["tokens"] = tokens.copy()
                    print(json.dumps(row), file=stream, flush=True)
                    print(case["id"], row["status"], flush=True)
    finally:
        index.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("split", choices=["dev", "hold", "fresh"])
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    asyncio.run(trial(args.split, args.output))

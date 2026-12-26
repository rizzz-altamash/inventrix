"""Run from ai-backend with python -m evaluation.benchmark. No network access."""

import json
from datetime import UTC, datetime
from hashlib import sha256
from importlib.metadata import version
from math import ceil
from pathlib import Path
from statistics import mean, median
from time import perf_counter

from app.retrieval.search import DenseIndex, Query
from .corpus import ADMIN, AS_OF, ROOT, label, load_registry

CASES = Path(__file__).with_name("cases.json")
GRID = tuple(i / 20 for i in range(2, 19))


def metrics(rows, cutoff):
    precision, recall, reciprocal, abstain = [], [], [], []
    for row in rows:
        expected = set(row["expected"])
        pages = list(dict.fromkeys(page for page, score in row["hits"] if score >= cutoff))[:5]
        if not expected:
            abstain.append(int(not pages))
            continue
        matched = expected.intersection(pages)
        precision.append(len(matched) / 5)
        recall.append(len(matched) / len(expected))
        reciprocal.append(next((1 / i for i, page in enumerate(pages, 1) if page in expected), 0))
    return {
        "answerable": len(recall), "unanswerable": len(abstain),
        "precision_at_5": mean(precision), "recall_at_5": mean(recall),
        "mrr_at_5": mean(reciprocal), "correct_abstentions": sum(abstain),
        "abstention_rate": mean(abstain),
    }


def calibrate(development):
    def objective(t):
        result = metrics(development, t)
        return result["recall_at_5"] + result["abstention_rate"], result["mrr_at_5"], t
    return max(GRID, key=objective)


def main():
    from app.retrieval.embeddings import MiniLM
    cases = json.loads(CASES.read_bytes())
    start = perf_counter()
    registry = load_registry()
    extracted = perf_counter()
    encoder = MiniLM()
    loaded = perf_counter()
    index = DenseIndex(registry, encoder)
    try:
        count = index.rebuild(ADMIN)
        ready = perf_counter()
        indexed_tokens = encoder.tokens

        def run(prefix, cutoff):
            rows = []
            for case_id, sku, question, expected in cases:
                if not case_id.startswith(prefix):
                    continue
                before = perf_counter()
                hits = index.search(ADMIN, Query(text=question, sku=sku, as_of=AS_OF), threshold=cutoff)
                rows.append({
                    "id": case_id, "expected": expected,
                    "hits": [(label(hit.evidence), hit.score) for hit in hits],
                    "ms": round(1000 * (perf_counter() - before), 3),
                })
            return rows

        dev = run("d", -1)
        cutoff = calibrate(dev)
        held = run("h", -1)
        measured = dev + held
        query_tokens = encoder.tokens - indexed_tokens
        # Confirm actual Qdrant thresholding matches offline scoring.
        filtered = run("d", cutoff) + run("h", cutoff)
        for raw, selected in zip(measured, filtered, strict=True):
            if [p for p, s in raw["hits"] if s >= cutoff] != [p for p, _ in selected["hits"]]:
                raise RuntimeError("Threshold replay mismatch")
        elapsed = sorted(r["ms"] for r in measured)
        files = [CASES, ROOT / "supplier_catalog.json", *sorted((ROOT / "pdfs").glob("*.pdf"))]
        report = {
            "run_utc": datetime.now(UTC).isoformat(), "as_of": AS_OF.isoformat(),
            "model": encoder.model_id, "dimension": encoder.dimension, "metric": "cosine",
            "index": "Qdrant local in-memory", "points": count, "chunker": "sections-v1",
            "versions": {name: version(name) for name in ("qdrant-client", "onnxruntime", "numpy", "tokenizers")},
            "sha256": {f.name: sha256(f.read_bytes()).hexdigest() for f in files},
            "seconds": {"extract": extracted - start, "load_model": loaded - extracted,
                        "index": ready - loaded},
            "tokens_with_special": {"index": indexed_tokens, "queries": query_tokens},
            "query_ms": {"n": len(elapsed), "p50": median(elapsed),
                         "p95": elapsed[ceil(.95 * len(elapsed)) - 1]},
            "cutoff": cutoff, "threshold_replay_verified": len(filtered),
            "development": {"raw": metrics(dev, -1), "filtered": metrics(dev, cutoff)},
            "held_out": {"raw": metrics(held, -1), "filtered": metrics(held, cutoff)},
            "raw_cases": measured,
        }
        print(json.dumps(report, indent=2, allow_nan=False))
    finally:
        index.close()


if __name__ == "__main__":
    main()

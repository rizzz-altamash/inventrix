"""Explicit synthetic-only ingestion and development/held-out retrieval evaluation."""

import argparse
import json
import os
from datetime import UTC, datetime

from qdrant_client.http.exceptions import UnexpectedResponse

from app.retrieval.cloud import COLLECTION, CloudIndex, cloud_client, create_snapshot
from app.retrieval.gemini import MODEL, gemini_encoder
from app.retrieval.search import DenseIndex, Query, RetrievalError
from .benchmark import CASES, calibrate, metrics
from .corpus import ADMIN, AS_OF, label, load_registry


class ReplayEncoder:
    """Keep fixture query vectors in memory for one threshold replay only."""

    def __init__(self, encoder):
        self.encoder = encoder
        self.model_id = encoder.model_id
        self.dimension = encoder.dimension
        self.vectors = {}

    def encode_documents(self, texts):
        return self.encoder.encode_documents(texts)

    def prepare(self, registry, cases):
        questions = []
        for _, sku, text, _ in cases:
            query = Query(text=text, sku=sku, as_of=AS_OF)
            if registry.eligible(ADMIN, sku=query.sku, as_of=query.as_of):
                questions.append(query.text)
        for start in range(0, len(questions), 16):
            batch = questions[start:start + 16]
            self.vectors.update(zip(batch, self.encoder.encode(batch), strict=True))

    def encode(self, texts):
        return [self.vectors[t] for t in texts]


def evaluate(registry, encoder, client=None):
    cases = json.loads(CASES.read_bytes())
    replay = ReplayEncoder(encoder)
    if client is None:
        index = DenseIndex(registry, replay)
        count = index.rebuild(ADMIN)
    else:
        index = CloudIndex(client, registry, ADMIN, replay)
        count = len(registry.indexable(ADMIN))

    def run(group, threshold):
        rows = []
        for case_id, sku, question, expected in group:
            hits = index.search(ADMIN, Query(text=question, sku=sku, as_of=AS_OF), threshold=threshold)
            rows.append({"id": case_id, "expected": expected,
                         "hits": [(label(h.evidence), h.score) for h in hits]})
        return rows

    try:
        dev = [c for c in cases if c[0].startswith("d")]
        held = [c for c in cases if c[0].startswith("h")]
        replay.prepare(registry, dev)
        development = run(dev, -1)
        cutoff = calibrate(development)
        replay.prepare(registry, held)
        held_out = run(held, -1)
        raw = development + held_out
        selected = run(dev + held, cutoff)
        for original, filtered in zip(raw, selected, strict=True):
            if [p for p, s in original["hits"] if s >= cutoff] != [p for p, _ in filtered["hits"]]:
                raise RetrievalError("Threshold replay mismatch")
        return {
            "index": COLLECTION if client is not None else "local-memory",
            "points": count, "cutoff": cutoff, "threshold_replay_verified": len(selected),
            "development": {"raw": metrics(development, -1), "filtered": metrics(development, cutoff)},
            "held_out": {"raw": metrics(held_out, -1), "filtered": metrics(held_out, cutoff)},
            "raw_cases": raw,
        }
    finally:
        index.close()


def required(name):
    value = os.getenv(name, "")
    if not value or not value.isascii() or not value.isprintable() or " " in value:
        raise SystemExit(f"Missing or invalid {name}")
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("local", "ingest", "evaluate"))
    mode = parser.parse_args().mode
    if os.getenv("GEMINI_EMBEDDING_MODEL", MODEL) != MODEL:
        raise SystemExit("Unexpected embedding model")
    if mode != "local":
        if os.getenv("QDRANT_COLLECTION", COLLECTION) != COLLECTION:
            raise SystemExit("Unexpected collection")
        url = required("QDRANT_URL")
        key = required("QDRANT_INGEST_API_KEY" if mode == "ingest" else "QDRANT_READ_API_KEY")
        if mode == "evaluate" and os.getenv("QDRANT_INGEST_API_KEY"):
            raise SystemExit("Remove ingestion credentials from the reader process")
    try:
        registry = load_registry()
        with gemini_encoder(required("GEMINI_API_KEY")) as encoder:
            if mode == "local":
                report = evaluate(registry, encoder)
            else:
                with cloud_client(url, key) as client:
                    if mode == "ingest":
                        count = create_snapshot(client, registry, ADMIN, encoder)
                        report = {"index": COLLECTION, "verified_points": count}
                    else:
                        report = evaluate(registry, encoder, client)
            report.update(run_utc=datetime.now(UTC).isoformat(), model=encoder.model_id,
                          dimension=encoder.dimension, requests=encoder.requests, inputs=encoder.inputs,
                          metered_responses=encoder.metered_responses,
                          reported_tokens=encoder.tokens if encoder.metered_responses else None)
            print(json.dumps(report, allow_nan=False))
    except UnexpectedResponse as exc:
        raise SystemExit(f"Qdrant HTTP {exc.status_code}") from None
    except RetrievalError as exc:
        raise SystemExit(str(exc)) from None
    except Exception:
        raise SystemExit("Retrieval check failed. Verify endpoint, credentials and network.") from None


if __name__ == "__main__":
    main()

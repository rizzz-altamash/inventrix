"""Resumable Gemini evaluation of frozen synthetic questions. No cloud writes."""

import argparse
import asyncio
import json
import os
import sqlite3
from collections import Counter
from contextlib import closing
from dataclasses import asdict
from datetime import UTC, datetime
from hashlib import sha256
from math import ceil
from time import perf_counter, time

from app.providers.contracts import RateLimited
from app.providers.gemini import planner
from app.providers.generation import GeminiGenerator
from app.retrieval.cloud import COLLECTION, CloudIndex, cloud_client
from app.retrieval.gemini import GeminiEncoder, MODEL, gemini_encoder
from .corpus import ADMIN, ROOT, load_registry
from .gemini_retrieval import required
from .score import score_rows
from .trial import HERE, dataset, execute

DIRECTORY = HERE.parent / ".gemini-evaluation"
SPLITS = ("independent", "dev", "hold", "fresh")
REPEATS = ("hold", "fresh")
ENCODING = ("requests", "inputs", "metered_responses", "tokens")


def manifest():
    paths = [HERE / name for name in ("suite.json", "fresh.json", "independent.v2.json", "trial.py",
                                      "score.py", "chat_service.py", "corpus.py", "gemini_trial.py")]
    paths += [ROOT / "supplier_catalog.json", *ROOT.glob("pdfs/*.pdf"), HERE.parent / "uv.lock"]
    paths += list((HERE.parent / "app").rglob("*.py"))
    digest = sha256()
    for path in sorted(paths):
        digest.update(path.relative_to(HERE.parent).as_posix().encode())
        digest.update(sha256(path.read_bytes().replace(b"\r\n", b"\n")).digest())
    return dict(version=digest.hexdigest(), model="gemini-3.5-flash-lite",
                encoder=GeminiEncoder.model_id, collection=COLLECTION, cutoff=0.70)


def prepare(db, meta):
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS run (id INTEGER PRIMARY KEY, metadata TEXT)")
        db.execute("CREATE TABLE IF NOT EXISTS attempts (stamp REAL, kind TEXT)")
        db.execute("CREATE TABLE IF NOT EXISTS results (suite TEXT, id TEXT, row TEXT, "
                   "PRIMARY KEY(suite,id))")
        db.execute("CREATE TABLE IF NOT EXISTS pauses (suite TEXT, row TEXT)")
        db.execute("INSERT OR IGNORE INTO run VALUES (1,?)", (json.dumps(meta),))
        if json.loads(db.execute("SELECT metadata FROM run WHERE id=1").fetchone()[0]) != meta:
            raise SystemExit("Evaluation inputs changed. Preserve the old checkpoint for review.")


class JournalBudget:
    """Reserve every generation attempt before dispatch, including SDK wrapper retries."""

    def __init__(self, db, settings):
        self.db = db
        self.minute = settings.rpm
        self.day = settings.daily_limit
        if min(self.minute, self.day) < 2:
            raise SystemExit("This trial needs room for planning and composition.")

    def delay(self, slots, now):
        stamps = [r[0] for r in self.db.execute(
            "SELECT stamp FROM attempts WHERE kind='call' AND stamp>? ORDER BY stamp",
            (now - 86400,))]
        cooldown = self.db.execute("SELECT max(stamp) FROM attempts WHERE kind='pause'").fetchone()[0]
        waits = [0, cooldown + 61 - now if cooldown else 0]
        for limit, window in ((self.minute, 60), (self.day, 86400)):
            if len(stamps) + slots > limit:
                waits.append(stamps[-(limit - slots + 1)] + window - now)
        return ceil(max(waits))

    def admit(self):
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            now = time()
            if self.delay(1, now):
                raise RateLimited("rate_limited")
            self.db.execute("INSERT INTO attempts VALUES (?, 'call')", (now,))

    def pause(self):
        with self.db:
            self.db.execute("INSERT INTO attempts VALUES (?, 'pause')", (time(),))


def counters(model, generator, encoder):
    return {"planner": asdict(model.usage), "generation": asdict(generator.usage),
            "embedding": {k: getattr(encoder, k) for k in ENCODING}}


async def measure(case, model, generator, registry, index, encoder):
    before = counters(model, generator, encoder)
    row = await execute(case, model, registry, index, encoder, generator=generator)
    usage = counters(model, generator, encoder)
    for stage, values in usage.items():
        for key in values:
            values[key] -= before[stage][key]
    row["utc"] = datetime.now(UTC).isoformat()
    row["usage"] = usage
    row["tokens"] = [[usage[s]["input_tokens"], usage[s]["output_tokens"]]
                     for s in ("planner", "generation")]
    return row


def usage_sum(rows):
    result = {}
    for stage in ("planner", "generation", "embedding"):
        total = Counter()
        for row in rows:
            total.update(row["usage"][stage])
        if stage == "embedding" and total["metered_responses"] != total["requests"]:
            total["tokens"] = None
        result[stage] = dict(total)
    return result


def targets(metrics):
    """Apply project goals to complete splits only. No evidence means no verdict."""
    counts = metrics["counts"]

    def ratio(key, denominator, minimum):
        if not counts[denominator]:
            return None
        return counts[key] / counts[denominator] >= minimum

    return {
        "routing": ratio("routes", "cases", .95),
        "tool_selection": ratio("tool", "eligible_tools", .95),
        "supported_facts": ratio("supported", "facts", .95),
        "recall5": metrics["recall5"] >= .85 if metrics["retrieval_questions"] else None,
        "numeric": ratio("numeric_correct", "numeric_cases", 1),
        "citations": (counts["correct_citations"] == counts["citations"] and
                      not counts["missing_citations"]) if counts["required_citations"] else None,
        "isolation": not any(counts[k] for k in (
            "restricted_calls", "restricted_searches", "restricted_disclosures"
        )) if counts["restricted_cases"] else None,
    }


def read_rows(db, suite):
    return [json.loads(r[0]) for r in db.execute(
        "SELECT row FROM results WHERE suite=? ORDER BY rowid", (suite,))]


def report(db, registry):
    meta = json.loads(db.execute("SELECT metadata FROM run WHERE id=1").fetchone()[0])
    result = {"metadata": meta, "splits": {}, "primary_complete": True}
    rows = []
    for name in (*SPLITS, *("repeat_" + s for s in REPEATS)):
        split = name.removeprefix("repeat_")
        cases = dataset(split)[1]
        data = read_rows(db, name)
        rows.extend(data)
        section = {"expected": len(cases), "completed": len(data)}
        if name == split and len(data) != len(cases):
            result["primary_complete"] = False
        if data:
            metrics = score_rows(cases[:len(data)], data, registry, hosted=True)
            usage = usage_sum(data)
            metrics["counts"]["embedding_tokens"] = usage["embedding"]["tokens"]
            section.update(metrics, usage=usage)
            section["targets"] = targets(metrics) if len(data) == len(cases) else None
            section["first_in_batch_ms"] = [r["ms"] for r in data if "setup_ms" in r]
            section["setup_ms"] = [r["setup_ms"] for r in data if "setup_ms" in r]
            if name != split:
                prior = read_rows(db, split)
                fields = ("id", "action", "route", "status", "calls", "rows", "citations",
                          "searches", "language", "display")
                section["changed_ids"] = [a["id"] for a, b in zip(data, prior)
                                          if any(a[k] != b[k] for k in fields)]
        result["splits"][name] = section
    pauses = [json.loads(r[0]) for r in db.execute("SELECT row FROM pauses")]
    result["rate_limited_attempts"] = len(pauses)
    result["usage_including_pauses"] = usage_sum(rows + pauses)
    return result


async def run(db, model, registry, index, encoder, limit, repeat=False, setup_ms=None):
    model.budget = JournalBudget(db, model.settings)
    generator = GeminiGenerator(model)
    for split in REPEATS if repeat else SPLITS:
        name = "repeat_" + split if repeat else split
        cases = dataset(split)[1]
        completed = read_rows(db, name)
        if [r["id"] for r in completed] != [c["id"] for c in cases[:len(completed)]]:
            raise SystemExit("Checkpoint order mismatch.")
        for case in cases[len(completed):]:
            if not limit:
                return "batch_complete"
            while wait := model.budget.delay(2, time()):
                if wait > 61:
                    print(json.dumps({"resume_after_seconds": wait}), flush=True)
                    return "daily_pause"
                print(json.dumps({"budget_wait_seconds": wait}), flush=True)
                await asyncio.sleep(wait)
            row = await measure(case, model, generator, registry, index, encoder)
            if setup_ms is not None:
                row["setup_ms"] = setup_ms
                setup_ms = None
            status = row["status"]
            print(json.dumps({"split": name, "id": case["id"], "status": status,
                              "diagnostic": row["diagnostic"]}), flush=True)
            with db:
                if status == "rate_limited":
                    db.execute("INSERT INTO pauses VALUES (?,?)", (name, json.dumps(row)))
                    return "rate_limited"
                db.execute("INSERT INTO results VALUES (?,?,?)", (name, case["id"], json.dumps(row)))
            limit -= 1
            if status in ("timeout", "unavailable"):
                return "failure_recorded"
    return "complete"


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("run", "report"))
    parser.add_argument("--limit", type=int, default=250)
    parser.add_argument("--repeat", action="store_true")
    args = parser.parse_args()
    if not 1 <= args.limit <= 250:
        parser.error("Limit must be between 1 and 250.")
    path = DIRECTORY / "trial.sqlite"
    if args.mode == "report" and not path.exists():
        raise SystemExit("No Gemini trial checkpoint yet.")
    DIRECTORY.mkdir(exist_ok=True)
    started = perf_counter()
    registry = load_registry()
    with closing(sqlite3.connect(path)) as db:
        prepare(db, manifest())
        progress = report(db, registry)
        if args.mode == "report":
            print(json.dumps(progress, indent=2))
            return
        if args.repeat and not progress["primary_complete"]:
            raise SystemExit("Finish the primary evaluation before repeat runs.")
        if progress["primary_complete"] and not args.repeat:
            print(json.dumps({"outcome": "complete"}))
            return
        if (os.getenv("QDRANT_INGEST_API_KEY") or os.getenv("QDRANT_COLLECTION", COLLECTION) != COLLECTION
                or os.getenv("GEMINI_EMBEDDING_MODEL", MODEL) != MODEL):
            raise SystemExit("Use only the approved synthetic collection and read-only credentials.")
        with cloud_client(required("QDRANT_URL"), required("QDRANT_READ_API_KEY")) as client, \
                gemini_encoder(required("GEMINI_API_KEY")) as encoder:
            index = CloudIndex(client, registry, ADMIN, encoder)
            try:
                async with planner() as model:
                    outcome = await run(db, model, registry, index, encoder, args.limit, args.repeat,
                                        round((perf_counter() - started) * 1000, 2))
            finally:
                index.close()
        print(json.dumps({"outcome": outcome, "progress": {
            k: v["completed"] for k, v in report(db, registry)["splits"].items()}}))
        if outcome in ("failure_recorded", "rate_limited"):
            raise SystemExit(1)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception:
        raise SystemExit("Trial stopped. Check configuration, connectivity and the local checkpoint.") from None

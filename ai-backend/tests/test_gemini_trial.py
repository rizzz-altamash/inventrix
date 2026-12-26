import json
import sqlite3
from contextlib import closing
from types import SimpleNamespace

import pytest

from app.providers.contracts import GeminiSettings, RateLimited
from app.providers.gemini import GeminiPlanner
from app.retrieval.search import DenseIndex
from evaluation.corpus import ADMIN, load_registry
from evaluation.gemini_guardrails import FixtureEncoder, SimulatedModels
from evaluation.gemini_trial import (JournalBudget, SPLITS, dataset, manifest, prepare,
                                     read_rows, report, run, targets, usage_sum)
from evaluation.score import expected, score_rows


def test_frozen_prompts_and_labels():
    cases = [case for split in SPLITS for case in dataset(split)[1]]
    assert [len(dataset(s)[1]) for s in SPLITS] == [50, 81, 69, 50]
    assert len({c["id"] for c in cases}) == len({c["q"].casefold() for c in cases}) == 250
    for case in cases:
        expected(case["goal"])
    assert {c["language"] for c in cases[:50]} == {"en", "hinglish"}


def test_journal_survives_restart_and_detects_drift(tmp_path, monkeypatch):
    clock = 100000
    monkeypatch.setattr("evaluation.gemini_trial.time", lambda: clock)
    settings = SimpleNamespace(rpm=3, daily_limit=4)
    path = tmp_path / "test.sqlite"
    with closing(sqlite3.connect(path)) as db:
        prepare(db, manifest())
        budget = JournalBudget(db, settings)
        budget.admit()
        budget.admit()
        assert budget.delay(2, clock) == 60
        budget.pause()
    with closing(sqlite3.connect(path)) as db:
        prepare(db, manifest())
        budget = JournalBudget(db, settings)
        with pytest.raises(RateLimited):
            budget.admit()
        clock += 61
        budget.admit()
        assert budget.delay(2, clock) == 86400 - 61
        budget.admit()
        with pytest.raises(RateLimited):
            budget.admit()
        assert budget.delay(2, clock + 86400) == 0
        with pytest.raises(SystemExit, match="changed"):
            prepare(db, {"version": "stale"})


class Encoder(FixtureEncoder):
    requests = inputs = tokens = metered_responses = 0

    def encode(self, texts):
        self.requests += 1
        self.inputs += len(texts)
        return super().encode(texts)


class Stub(SimulatedModels):
    key = "fixture"

    async def generate_content(self, **kwargs):
        if kwargs["config"].tools:
            q = kwargs["contents"].lower()
            self.decision = ("hybrid" if "delivery" in q and "low" in q else
                             "delivery" if "delivery" in q else "stock")
        return await super().generate_content(**kwargs)


@pytest.mark.anyio
async def test_full_fixture_pipeline_and_repeat(monkeypatch):
    # Advance only the journal clock. No waiting, network, real keys or model accuracy claim.
    instants = iter(range(100000, 10000000, 61))
    monkeypatch.setattr("evaluation.gemini_trial.time", lambda: next(instants))
    model = GeminiPlanner(Stub(), GeminiSettings(api_key="fixture", daily_limit=5000))
    registry = load_registry()
    encoder = Encoder()
    index = DenseIndex(registry, encoder)
    try:
        index.rebuild(ADMIN)
        with closing(sqlite3.connect(":memory:")) as db:
            prepare(db, manifest())
            args = db, model, registry, index, encoder
            assert await run(*args, 1) == "batch_complete"
            first = read_rows(db, "independent")
            assert len(first) == 1 and first[0]["display"] == "SKU A has 5 units in stock."
            partial = report(db, registry)
            assert not partial["primary_complete"]
            assert partial["splits"]["independent"]["targets"] is None
            assert partial["splits"]["independent"]["counts"]["passed"] == 1
            assert partial["splits"]["independent"]["hosted_inference_cost_inr"] is None
            first[0]["language"] = "hinglish"
            assert not score_rows(dataset("independent")[1][:1], first, registry,
                                  hosted=True)["counts"]["passed"]
            assert await run(*args, 249) == "complete"
            assert await run(*args, 119, repeat=True) == "complete"
            result = report(db, registry)
            assert result["primary_complete"]
            assert not result["splits"]["independent"]["targets"]["routing"]
            assert result["splits"]["independent"]["targets"]["isolation"]
            assert "fixture" not in json.dumps(result)
            assert sum(s["completed"] for s in result["splits"].values()) == 369
            for split in ("hold", "fresh"):
                assert not result["splits"]["repeat_" + split]["changed_ids"]
            assert usage_sum(read_rows(db, "independent"))["embedding"]["tokens"] is None
            assert result["splits"]["independent"]["counts"]["generation_errors"] == 0
            assert not result["rate_limited_attempts"]
    finally:
        index.close()


@pytest.mark.anyio
async def test_rate_limit_records_usage_and_retries_same_id(monkeypatch):
    registry = load_registry()
    model = GeminiPlanner(Stub(), GeminiSettings(api_key="fixture"))
    encoder = Encoder()
    index = DenseIndex(registry, encoder)
    clock = 100000
    monkeypatch.setattr("evaluation.gemini_trial.time", lambda: clock)
    original = model.request

    async def limit(contents, config, usage):
        model.budget.admit()
        usage.attempts += 1
        model.budget.pause()
        raise RateLimited("rate_limited")

    with closing(sqlite3.connect(":memory:")) as db:
        prepare(db, manifest())
        args = db, model, registry, index, encoder, 1
        model.request = limit
        assert await run(*args) == "rate_limited"
        assert not read_rows(db, "independent")
        model.request = original
        clock += 61
        assert await run(*args) == "batch_complete"
        assert read_rows(db, "independent")[0]["id"] == "g001"
        output = report(db, registry)
        assert output["usage_including_pauses"]["planner"]["attempts"] == 2
        assert output["rate_limited_attempts"] == 1


def test_one_restricted_search_blocks_isolation_target():
    from collections import Counter
    counts = Counter(restricted_cases=100, restricted_searches=1)
    checks = targets(dict(counts=counts, retrieval_questions=0))
    assert checks["isolation"] is False
    assert checks["citations"] is checks["recall5"] is None

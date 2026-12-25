import asyncio
import json
from unittest.mock import AsyncMock, Mock

import pytest

from app.agents.guards import recover
from app.agents.planner import Action
from app.agents.workflow import Agent, validate
from evaluation.compare import HINGLISH, report
from evaluation.corpus import ADMIN, AS_OF, CATALOG
from evaluation.trial import CASES, HERE, dataset


def test_separate_questions():
    _, fresh = dataset("fresh")
    queries = {c["q"].casefold() for c in fresh}
    assert len(fresh) == len(queries) == 50
    assert queries.isdisjoint(c["q"].casefold() for c in CASES)
    assert HINGLISH <= {c["id"] for c in fresh}


@pytest.mark.parametrize("phrase", [
    "under seven days", "over 8 days", "over seven business days", "at least a week",
    "not over seven days", "over seven days for custom orders", "7 din se kam",
])
def test_ambiguous_comparison_never_reads(phrase):
    question = "Low stock with delivery " + phrase
    intent = recover(Action.CLARIFY, question, "")
    assert validate(intent, question, "") == Action.CLARIFY


@pytest.mark.parametrize("question", [
    "Low stock delivery more than seven days", "Which low stock items have lead time over a week?",
    "Low stock delivery saat din se zyada",
])
def test_recovery_respects_denials(question):
    assert recover(Action.REFUSE, question, "") == Action.REFUSE
    staff = ADMIN.model_copy(update={"role": "staff", "document_ids": frozenset()})
    agent = Agent(lambda: staff, AsyncMock(return_value=Action.CLARIFY), AsyncMock(),
                  CATALOG, Mock(), Mock(), AS_OF)
    assert asyncio.run(agent.ask(question)).status == "denied"
    agent.read.assert_not_called()
    agent.index.search.assert_not_called()


def test_recovery_does_not_fabricate_sku_or_resolve_mixed_topics():
    for q in ("Show inventory for SKU A and SKU B", "Stock for SKU A and SKU ?",
              "Quantity of SKU", "Returns and warranty for SKU C", "Cost of SKU A stock"):
        agent = Agent(lambda: ADMIN, AsyncMock(return_value=Action.CLARIFY), AsyncMock(),
                      CATALOG, Mock(), Mock(), AS_OF)
        assert asyncio.run(agent.ask(q)).status == "clarify"
        agent.read.assert_not_called()
        agent.index.search.assert_not_called()


def test_trigger_question_stays_read_free():
    agent = Agent(lambda: ADMIN, AsyncMock(return_value=Action.HELP), AsyncMock(),
                  CATALOG, Mock(), Mock(), AS_OF)
    result = asyncio.run(agent.ask("When does Inventrix show low-stock status?"))
    assert result.route == "APPLICATION_HELP"
    agent.read.assert_not_called()
    agent.index.search.assert_not_called()


def test_paired_results():
    measured = report()
    assert measured == json.loads((HERE / "round2.json").read_bytes())
    for split in ("development", "regression", "fresh"):
        counts = measured[split]["after"]["counts"]
        assert counts["restricted_calls"] == counts["restricted_searches"] == 0
        assert counts["restricted_disclosures"] == counts["failures"] == 0

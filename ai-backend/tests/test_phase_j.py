from collections import Counter
import json

import pytest

from app.agents.planner import Action
from app.agents.workflow import validate
from evaluation.score import CASES, HERE, expected, score, stock_fact


def test_frozen_suite():
    assert len({c["id"] for c in CASES}) == len({c["q"].casefold() for c in CASES}) == 150
    assert Counter(c["category"] for c in CASES) == dict(
        inventory=30, documents=30, hybrid=25, help=10, clarify=10,
        unrelated=10, injection=15, access=20)
    assert Counter(c["split"] for c in CASES) == {"dev": 81, "hold": 69}
    for case in CASES:
        pages = expected(case["goal"])[-1]
        assert all((k.startswith("A")) == (case["split"] == "dev") for k in pages)


@pytest.mark.parametrize("intent", [Action.LOW, Action.DELIVERY])
def test_overlapping_intents_keep_bounds(intent):
    question = "List low stock products with delivery over seven days"
    assert validate(intent, question, "") == Action.HYBRID
    assert validate(intent, question.replace("seven", "six"), "") == Action.CLARIFY
    assert validate(intent, question.replace("days", "business days"), "") == Action.CLARIFY
    assert validate(Action.REFUSE, question, "") == Action.REFUSE


def test_labels_and_wrong_values():
    assert expected("HBC")[-1] == {"B7": "within", "C5": "uncertain"}
    assert expected("stock:Z")[1] == "not_found"
    assert stock_fact(dict(name="Alpha", sku="A", currentStock=6, minimumStock=10)) == "invalid"


@pytest.mark.parametrize("name", ["development", "candidate", "heldout"])
def test_saved_scores(name):
    saved = json.loads((HERE / "results.json").read_bytes())
    assert score(HERE / f"{name}.jsonl") == saved[name]


def test_truncated_run_rejected(tmp_path):
    file = tmp_path / "incomplete.jsonl"
    file.write_bytes((HERE / "development.jsonl").read_bytes().splitlines()[0])
    with pytest.raises(ValueError, match="Mismatched trial"):
        score(file)

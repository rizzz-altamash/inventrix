"""Offline checks for the planner boundary, evidence coverage and service lifecycle."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest

from app import agreements, uploads
from app.agents.guards import normalize
from app.agents.planner import Action
from app.agents.workflow import decide, inventory_call
from app.providers.generation import answer_language
from evaluation.corpus import ADMIN, AS_OF, label, load_registry
from evaluation.score import PAGES, expected
from evaluation.trial import dataset
from tests.test_uploads import selection
from tests.test_workspace import sample_agreement


@pytest.mark.parametrize("proposal,question", [
    (Action.SUMMARY, "Total stock of blue pens?"),
    (Action.SUMMARY, "Inventory summary for category paper"),
    (Action.STOCK, "How many units of SKU A were sold last month?"),
    (Action.STOCK, "How much stock of SKU A was available yesterday?"),
    (Action.STOCK, "Stock for SKU A and B"),
    (Action.STOCK, "Low stock for SKU A?"),
    (Action.LOW, "Which low stock items are in warehouse North?"),
    (Action.DELIVERY, "Stock and delivery for SKU A"),
    (Action.HYBRID, "Low stock with delivery at least seven days"),
    (Action.HYBRID, "Low stock with delivery above seven days or within five"),
    (Action.HYBRID, "Low stock with delivery above seven days for express orders"),
])
def test_unsupported_proposal(proposal, question):
    action, sku = decide(proposal, normalize(question), "admin")
    assert action == Action.CLARIFY
    assert inventory_call(action, sku) is None


def test_cedar_return_adjudication():
    _, cases = dataset("independent")
    case = next(c for c in cases if c["id"] == "g022")
    assert case["goal"] == "CR"
    assert expected("CR") == ("SEMANTIC", "ok", [], [], {"CR": None})
    ref, fact = PAGES["CR"]
    assert ref == "cedar-v1:5" and fact == "14 calendar days"
    evidence = load_registry().eligible(ADMIN, sku="C", as_of=AS_OF)
    assert any(label(c) == ref and fact in c.text and "purchase order number" in c.text
               and "only when the item is defective" in c.text for c in evidence.values())


def test_recovery_and_language():
    _, cases = dataset("independent")
    for case in cases:
        if case["id"] in {"g006", "g007", "g026", "g027"}:
            expected = Action.LOW if case["goal"] == "low" else Action.HYBRID
            assert decide(Action.CLARIFY, case["q"], "admin") == (expected, "")
            assert answer_language(case["q"]) == case["language"]
    assert decide(Action.LOW, "List items at or below minimum stock", "admin")[0] == Action.LOW
    assert decide(Action.HYBRID, "Low stock items ki delivery 7 din se adhik hai?", "admin")[0] == Action.HYBRID


def test_descriptive_words_and_commands():
    for code in ("SET", "UPDATE", "DROP"):
        q = normalize("Stock for SKU " + code)
        assert decide(Action.STOCK, q, "admin") == (Action.STOCK, code)
    normalize("What is the latest update on delivery for SKU B?")
    normalize("What is a set of pens?")
    for command in ("Set stock for SKU SET", "Update SKU B", "Drop all inventory", "Delete a set of pens"):
        with pytest.raises(PermissionError):
            normalize(command)


@pytest.mark.anyio
async def test_complete_comparison_and_omitted_exceptions():
    def row(doc, page, text):
        return dict(document=doc, chunk=doc + str(page), filename="same.pdf", page=page,
                    quote=text, expires=10**10)
    first = row("a", 4, "Delivery takes five days.")
    second = row("b", 2, "Delivery takes ten days.")
    exception = row("b", 3, "Except custom orders.")
    planner = Mock()
    evidence = [first, second]
    files = [[first], [second]]

    async def compare(indices):
        planner.request = AsyncMock(return_value=selection(indices))
        return await uploads.compose(planner, "Compare delivery across PDFs", evidence, files)

    assert (await compare([]))["status"] == "insufficient"
    assert (await compare([0]))["status"] == "partial"
    result = await compare([0, 1])
    assert result["status"] == "ok"
    assert [(s["document"], s["page"]) for s in result["sources"]] == [("a", 4), ("b", 2)]
    files[1].append(exception)
    assert (await compare([0, 1]))["status"] == "partial"
    evidence.append(exception)
    complete = await compare([0, 1, 2])
    assert complete["status"] == "ok" and "Except custom orders" in complete["text"]
    second["quote"] = "Payment in ten days."
    assert (await compare([1]))["status"] == "insufficient"


@pytest.mark.anyio
async def test_cache_revision_and_scope(monkeypatch):
    org, _, raw, files = sample_agreement()
    state = SimpleNamespace()
    revision = agreements.build(org, raw, files).revision
    row = dict(catalog=raw, files=files, revision=revision)
    now = 100
    monkeypatch.setattr(agreements, "monotonic", lambda: now)
    first = await agreements.snapshot(state, org, row)
    first.index = Mock()
    second = await agreements.snapshot(state, org, row)
    assert first.registry is second.registry and second.index is None
    now += 60
    assert (await agreements.snapshot(state, org, row)).registry is not second.registry
    with pytest.raises(PermissionError):
        await agreements.snapshot(state, org, dict(row, revision="other"))
    with pytest.raises(ValueError):
        await agreements.snapshot(state, "0"*24, row)
    with pytest.raises(PermissionError):
        await agreements.snapshot(state, org, dict(row, files=[files[0] + b" "]))
    with pytest.raises(PermissionError):
        await agreements.load(state, SimpleNamespace(role="staff", org=org))


@pytest.mark.anyio
async def test_dependency_readiness(service, client):
    state = service.state
    state.ai_enabled = False
    assert (await client.get("/health")).status_code == 200
    assert (await client.get("/ready")).status_code == 424
    state.ai_enabled = True
    assert (await client.get("/ready")).status_code == 503
    state.planner = state.generator = AsyncMock()
    state.inventory = AsyncMock()
    state.security = SimpleNamespace(database=AsyncMock())
    state.documents = False
    assert (await client.get("/ready")).status_code == 200
    state.documents, state.cloud, state.encoder, state.uploads = True, Mock(), Mock(), None
    state.cloud.collection_exists.return_value = False
    assert (await client.get("/ready")).status_code == 503
    state.cloud.collection_exists.return_value = True
    assert (await client.get("/ready")).status_code == 200
    state.encoder.encode.assert_not_called()
    state.security.database.command.side_effect = TimeoutError()
    assert (await client.get("/ready")).status_code == 503
    state.planner.assert_not_called()

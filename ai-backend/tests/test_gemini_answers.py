import json
from unittest.mock import AsyncMock, Mock

import httpx
import numpy as np
import pytest
from qdrant_client import QdrantClient

from app.agents.grounded import ask_grounded
from app.agents.planner import Action
from app.agents.workflow import Agent
from app.providers.contracts import GeminiSettings
from app.providers.gemini import FUNCTION, planner
from app.providers.generation import GeminiGenerator, answer_language
from app.retrieval.cloud import CloudIndex, create_snapshot
from app.retrieval.gemini import GeminiEncoder
from app.retrieval.search import Hit
from evaluation.chat_service import read_sample
from evaluation.corpus import ADMIN, AS_OF, CATALOG, load_registry
from evaluation.gemini_answers import run


@pytest.fixture(scope="module")
def registry():
    return load_registry()


@pytest.fixture
def index(registry):
    def search(scope, query, *, threshold):
        assert threshold == 0.70
        return [Hit(0.9, c) for c in registry.eligible(scope, sku=query.sku, as_of=AS_OF).values()]
    return Mock(search=search)


@pytest.fixture
def network(monkeypatch):
    actions = iter(("stock", "delivery", "hybrid"))
    prompts = []

    async def send(self, request, **kwargs):
        data = json.loads(request.content)
        assert "x-server-timeout" not in request.headers
        if "tools" in data:
            part = {"functionCall": {"name": FUNCTION, "args": {"action": next(actions)}}}
        else:
            config = data["generationConfig"]
            assert config["responseMimeType"] == "application/json"
            assert config["maxOutputTokens"] == 768
            assert "toolConfig" not in data
            prompt = json.loads(data["contents"][0]["parts"][0]["text"])
            prompts.append(prompt)
            part = {"text": json.dumps(prompt["facts"][::-1])}
        return httpx.Response(200, request=request, json={
            "candidates": [{"finishReason": "STOP", "content": {"parts": [part]}}],
            "usageMetadata": {"totalTokenCount": 17}})

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    return prompts


@pytest.mark.anyio
async def test_sdk_smoke(registry, index, network, capsys, monkeypatch):
    now = 0

    async def advance(seconds, *args, **kwargs):
        nonlocal now
        now += seconds

    monkeypatch.setattr("app.providers.usage.monotonic", lambda: now)
    sleep = AsyncMock(side_effect=advance)
    monkeypatch.setattr("evaluation.gemini_answers.asyncio.sleep", sleep)
    async with planner(GeminiSettings(api_key="dummy", rpm=5)) as model:
        assert await run(model, registry, index)
    output = [json.loads(line) for line in capsys.readouterr().out.splitlines()]
    replies = [row for row in output if "case" in row]
    assert [r["language"] for r in replies] == ["en", "hinglish", "en"]
    assert "[1, v2, p4]" in replies[1]["text"]
    assert "uncertain" in replies[2]["text"] and "incomplete" in replies[2]["text"]
    assert "SKU A (5 units)" in replies[2]["text"]
    assert replies[2]["text"].endswith("separate confirmation.\nCoverage is incomplete.")
    assert "SKU C (4 units)" in replies[2]["text"].splitlines()[0]
    assert replies[2]["text"].splitlines()[0].endswith("[3, v1, p6]")
    assert [p["language"] for p in network] == ["en", "hinglish", "en"]
    assert "Jaankari" not in str(network[2]) and "Custom orders require" not in str(network[1])
    assert output[-1]["generation"]["total_tokens"] == output[-1]["planner"]["total_tokens"] == 51
    assert len(network) == 3
    assert all(s not in str(network) for s in (ADMIN.organization_id, "Alpha", "supplier_id", "dummy"))
    sleep.assert_any_await(61)


@pytest.mark.parametrize("question,expected", [
    ("Which low stock products have delivery over seven days?", "en"),
    ("SKU A delivery kitne din mein hogi?", "hinglish"),
    ("Low stock aur lead time saat din se adhik, kaun se products?", "hinglish"),
    ("How many units of SKU HAI remain?", "en"),
    ("SKU B ka stock batao in English", "en"),
    ("Show low stock products in Hinglish", "hinglish"),
])
def test_language_policy(question, expected):
    assert answer_language(question) == expected


def agent(registry, index, action):
    return Agent(lambda: ADMIN, AsyncMock(return_value=action), read_sample, CATALOG,
                 registry, index, AS_OF, retrieval_threshold=0.70)


@pytest.mark.anyio
async def test_threshold_and_citation_with_qdrant(registry, monkeypatch, network):
    class Encoder:
        model_id = GeminiEncoder.model_id
        dimension = GeminiEncoder.dimension

        def encode_documents(self, texts):
            vectors = np.zeros((len(texts), self.dimension))
            for i, text in enumerate(texts):
                vectors[i, 0 if "Return window" in text else 1] = 1
            return vectors

        def encode(self, texts):
            vectors = np.zeros((len(texts), self.dimension))
            vectors[:, 0] = self.score
            vectors[:, 2] = np.sqrt(1 - self.score ** 2)
            return vectors

    encoder = Encoder()
    database = QdrantClient(":memory:")
    monkeypatch.setattr(database, "create_payload_index", Mock())
    try:
        create_snapshot(database, registry, ADMIN, encoder)
        index = CloudIndex(database, registry, ADMIN, encoder)
        target = agent(registry, index, Action.RETURNS)
        async with planner(GeminiSettings(api_key="dummy")) as model:
            generator = GeminiGenerator(model)
            question = "Which number should I include when requesting a return for SKU C?"
            encoder.score = 0.68584734
            withheld = await ask_grounded(target, generator, question)
            assert withheld.answer.status == "insufficient"
            assert not network and not withheld.answer.citations
            encoder.score = 0.75
            accepted = await ask_grounded(target, generator, question)
            assert accepted.language == "en" and "[1, v1, p5]" in accepted.text
            assert len(network) == 1
    finally:
        database.close()


@pytest.mark.anyio
@pytest.mark.parametrize("question,action,expected", [
    ("What is the return window for SKU A?", Action.RETURNS, "purchase order number"),
    ("What is the warranty for SKU C?", Action.WARRANTY, "incorrect installation"),
    ("When is payment due for SKU C?", Action.PAYMENT, "undisputed balance"),
    ("List low stock products", Action.LOW, "B (8)"),
    ("Show inventory summary", Action.SUMMARY, "17 units"),
])
async def test_supported_claims(registry, index, network, question, action, expected):
    async with planner(GeminiSettings(api_key="dummy")) as model:
        reply = await ask_grounded(agent(registry, index, action), GeminiGenerator(model), question)
    assert reply.language == "en" and expected in reply.text


@pytest.mark.anyio
@pytest.mark.parametrize("question,action", [
    ("Delete SKU A", Action.STOCK), ("Stock for SKU Z?", Action.STOCK),
    ("How do I check low stock?", Action.HELP), ("When is delivery for SKU A?", Action.DELIVERY),
    ("What about this?", Action.CLARIFY),
])
async def test_no_generation_without_evidence(registry, question, action):
    generator = Mock(compose=AsyncMock())
    reply = await ask_grounded(agent(registry, Mock(search=Mock(return_value=[])), action),
                               generator, question)
    assert reply.text == reply.answer.text and reply.language is None
    generator.compose.assert_not_awaited()


@pytest.mark.anyio
@pytest.mark.parametrize("bad", ["quantity", "page", "omit", "duplicate", "truncated", "language",
                                 "tool", "malformed", "rate", "timeout", "revoked"])
async def test_unsafe_answer_is_withheld(registry, index, monkeypatch, bad):
    scopes = [ADMIN]
    target = Agent(lambda: scopes[0], AsyncMock(return_value=Action.HYBRID), read_sample,
                   CATALOG, registry, index, AS_OF, retrieval_threshold=0.70)

    async def send(self, request, **kwargs):
        if bad == "rate":
            return httpx.Response(429, request=request, json={"error": {"message": "private"}})
        if bad == "timeout":
            raise httpx.ReadTimeout("private")
        facts = json.loads(json.loads(request.content)["contents"][0]["parts"][0]["text"])["facts"]
        lines = list(facts)
        if bad == "language":
            lines[-1] = "Jaankari adhuri hai."
        if bad == "quantity":
            lines[0] = lines[0].replace("5 units", "999 units")
        if bad == "page":
            lines[0] += " [p99]"
        if bad == "omit":
            lines.pop()
        if bad == "duplicate":
            lines[1] = lines[0]
        if bad == "revoked":
            scopes[0] = ADMIN.model_copy(update={"document_ids": frozenset()})
        part = {"text": "private" if bad == "malformed" else json.dumps(lines)}
        if bad == "tool":
            part = {"functionCall": {"name": "delete", "args": {}}}
        return httpx.Response(200, request=request, json={"candidates": [{
            "finishReason": "MAX_TOKENS" if bad == "truncated" else "STOP",
            "content": {"parts": [part]}}]})

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    async with planner(GeminiSettings(api_key="dummy")) as model:
        reply = await ask_grounded(target, GeminiGenerator(model),
                                   "Which low-stock products have delivery times over seven days?")
    assert reply.answer.status == {"rate": "rate_limited", "timeout": "timeout",
                                   "revoked": "denied"}.get(bad, "unavailable")
    assert not reply.answer.citations and reply.answer.inventory is None
    assert "private" not in repr(reply) and "999" not in reply.text

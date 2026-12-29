"""Opt-in answer composition. Preserve the graph's canonical evidence contract."""

import asyncio
import re
from collections import Counter
from dataclasses import dataclass, replace
from uuid import uuid4

from ..providers.contracts import ProviderFailure, RateLimited
from ..providers.generation import GeminiGenerator, Line, answer_language
from ..tools.contracts import Summary
from .evidence import DELIVERY, TOPICS, extract
from .guards import inventory_total, normalize, verify_inventory
from .planner import Action
from .workflow import Agent, Answer


@dataclass(frozen=True)
class Reply:
    answer: Answer
    text: str
    language: str | None = None
    diagnostic: str | None = None


def _inventory(result):
    verify_inventory(result)
    if not result.rows:
        return ()
    first = result.rows[0]
    if isinstance(first, Summary):
        return (
            Line(f"{first.activeProducts} active products have {first.totalUnits} units in total.",
                 f"{first.activeProducts} active products mein total {first.totalUnits} units hain."),
            Line(f"{first.lowStockProducts} products are low on stock, including "
                 f"{first.outOfStockProducts} out of stock.",
                 f"{first.lowStockProducts} products low stock mein hain, jinmein se "
                 f"{first.outOfStockProducts} out of stock hain."),
        )
    if result.tool == "get_product_stock":
        return (Line(f"SKU {first.sku} has {first.currentStock} units in stock.",
                     f"SKU {first.sku} ke stock mein {first.currentStock} units hain."),)
    listing = ", ".join(f"{row.sku} ({row.currentStock})" for row in result.rows)
    return (Line(f"Low-stock SKUs with remaining units: {listing}.",
                 f"In SKUs ka stock low hai (remaining units): {listing}."),)


def _clause(topic, citation, position, stock):
    quote = citation.quote
    sku = citation.sku
    source = f" [{position}, v{citation.version}, p{citation.page}]"
    if topic == Action.DELIVERY:
        match = DELIVERY.fullmatch(quote)
        days = match[2] + ("-" + match[3] if match[3] else "")
        if citation.comparison:
            en, hi = {
                "over": ("over seven days", "saat din se zyada"),
                "within": ("within seven days", "saat din ke andar"),
                "uncertain": ("uncertain whether this exceeds seven days", "saat din se zyada hona pakka nahi"),
            }[citation.comparison]
            return Line(f"SKU {sku} ({stock} units), standard delivery in {days} calendar days, {en}.",
                        f"SKU {sku} ({stock} units) ki standard delivery {days} calendar din mein, {hi}.",
                        source)
        return Line(f"SKU {sku} takes {days} calendar days from written order confirmation for "
                    "standard delivery. Custom orders require a separately confirmed date.",
                    f"SKU {sku} ki standard delivery written order confirmation ke {days} calendar din "
                    "baad hoti hai. Custom orders ki date alag se confirm karni hogi.", source)
    # extract() has already validated both the clause and its exceptions.
    n = re.search(r"(\d+) (?:calendar days|months)", quote)[1]
    if topic == Action.RETURNS:
        return Line(f"Request a return for SKU {sku} within {n} calendar days of receipt. Include the "
                    "purchase order number. Opened packaging qualifies only for defective items.",
                    f"SKU {sku} milne ke {n} calendar din ke andar return request karo. Purchase order "
                    "number do. Opened packaging sirf defective item ke liye eligible hai.", source)
    if topic == Action.WARRANTY:
        return Line(f"SKU {sku} manufacturing faults are covered for {n} months from the invoice date. "
                    "Damage from incorrect installation or storage is excluded.",
                    f"SKU {sku} ke manufacturing faults invoice date se {n} months tak covered hain. "
                    "Galat installation ya storage se hua damage covered nahi hai.", source)
    if topic == Action.PAYMENT:
        return Line(f"SKU {sku} payment is due within {n} calendar days of invoice acceptance. "
                    "Separate disputed items and pay the undisputed balance by the original due date.",
                    f"SKU {sku} ka payment invoice acceptance ke {n} calendar din ke andar due hai. "
                    "Disputed items alag karo aur baaki balance original due date tak pay karo.", source)
    raise PermissionError


def _facts(agent, scope, answer):
    if agent.scope() != scope:
        raise PermissionError
    if answer.route == "STRUCTURED":
        lines = list(_inventory(answer.inventory))
    else:
        lines = []
        hybrid = answer.route == "HYBRID"
        stock = {r.sku: r.currentStock for r in answer.inventory.rows} if hybrid else {}
        for i, citation in enumerate(answer.citations, 1):
            eligible = agent.registry.eligible(scope, sku=citation.sku, as_of=agent.as_of)
            chunk = eligible.get(citation.chunk_id)
            topics = (Action.DELIVERY,) if hybrid else TOPICS
            topic = next((t for t in topics if chunk and
                          extract(chunk, citation.sku, t, hybrid) == citation), None)
            if topic is None:
                raise PermissionError
            lines.append(_clause(topic, citation, i, stock.get(citation.sku)))
        if hybrid and lines:
            lines.append(Line("Times start at written order confirmation. Custom dates require separate confirmation.",
                              "Time written order confirmation se hai. Custom dates alag se confirm karni hongi.",
                              footer=True))
    if lines and answer.status == "partial":
        lines.append(Line("Coverage is incomplete.", "Jaankari adhuri hai.", footer=True))
    return tuple(lines)


def _verify_display(question, lines, language, text):
    """Independently bind each rendered claim to its own source and closing caveats."""
    if language != answer_language(question) or not isinstance(text, str) or len(text) > 12000:
        raise PermissionError
    body, footer = [], []
    for line in lines:
        sentence = line.english if language == "en" else line.hinglish
        (footer if line.footer else body).append(sentence + line.source)
    rendered = text.split("\n")
    if Counter(rendered[:len(body)]) != Counter(body) or rendered[len(body):] != footer:
        raise PermissionError


async def ask_grounded(agent: Agent, generator: GeminiGenerator, question: str) -> Reply:
    try:
        scope = agent.scope()
    except Exception:
        denied = Answer("REFUSAL", "denied", "Unable to answer safely.", (), uuid4().hex)
        return Reply(denied, denied.text, diagnostic="scope_unavailable")

    def pinned_scope():
        if agent.scope() != scope:
            raise PermissionError
        return scope

    answer = await replace(agent, scope=pinned_scope).ask(question)
    if answer.route not in ("STRUCTURED", "SEMANTIC", "HYBRID") or answer.status not in ("ok", "partial"):
        return Reply(answer, answer.text)
    try:
        lines = _facts(agent, scope, answer)
        if not lines:
            return Reply(answer, answer.text)
        question = normalize(question)
        if (inventory_total(question) and answer.status == "ok"
                and answer.inventory and type(answer.inventory.rows[0]) is Summary):
            row = answer.inventory.rows[0]
            available = row.activeProducts - row.outOfStockProducts
            language = answer_language(question)
            if "product" in question.lower():
                if "available" in question.lower():
                    text = (f"{available} active products stock mein hain." if language == "hinglish" else
                            f"{available} active products are in stock.")
                else:
                    text = f"{row.activeProducts} active products."
            else:
                text = (f"Total stock mein {row.totalUnits} units hain." if language == "hinglish" else
                        f"Total stock is {row.totalUnits} units.")
            return Reply(answer, text, language)
        if answer.route == "HYBRID" and len(lines) > 8:
            # Keep the generation budget fixed for a full recruiter batch.
            language = answer_language(question)
            text = "\n".join((line.english if language == "en" else line.hinglish) + line.source for line in lines)
        else:
            async with asyncio.timeout(30):
                language, text = await generator.compose(question, lines)
        if _facts(agent, scope, answer) != lines:
            raise PermissionError
        _verify_display(question, lines, language, text)
        return Reply(answer, text, language)
    except RateLimited:
        status, diagnostic = "rate_limited", "rate_limited"
    except TimeoutError:
        status, diagnostic = "timeout", "timeout"
    except PermissionError:
        status, diagnostic = "denied", "evidence_changed"
    except ProviderFailure as exc:
        status = "unavailable"
        code = str(exc)
        diagnostic = code if code in {
            "invalid_evidence", "invalid_generation", "unsupported_generation",
            "transport_error", "sdk_validation", "sdk_error", "unavailable",
        } else "generation_error"
        if re.fullmatch(r"http_[45][0-9]{2}(?:_[a-zA-Z0-9_]+)?", code):
            diagnostic = code[:8]
    except Exception:
        status, diagnostic = "unavailable", "generation_error"
    denied = Answer("REFUSAL", status, "Unable to answer safely.", answer.trace, answer.request_id)
    return Reply(denied, denied.text, diagnostic=diagnostic)

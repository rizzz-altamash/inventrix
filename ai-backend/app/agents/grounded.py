"""Opt-in answer composition. Preserve the graph's canonical evidence contract."""

import asyncio
import re
from collections import Counter
from dataclasses import dataclass, replace
from uuid import uuid4

from ..providers.contracts import ProviderFailure, RateLimited
from ..providers.generation import GeminiGenerator, Line, answer_language
from ..tools.contracts import Summary
from .evidence import DELIVERY, TOPICS, differing_terms, extract
from .guards import inventory_total, normalize, verify_inventory
from .planner import Action
from .workflow import Agent, Answer


@dataclass(frozen=True)
class Reply:
    answer: Answer
    text: str
    language: str | None = None
    diagnostic: str | None = None


def _inventory(result, hindi=False):
    verify_inventory(result)
    if not result.rows:
        return ()
    first = result.rows[0]
    if hindi:
        if isinstance(first, Summary):
            return (Line("", f"{first.activeProducts} सक्रिय उत्पादों की कुल {first.totalUnits} इकाइयाँ हैं।"),
                    Line("", f"{first.lowStockProducts} उत्पादों का स्टॉक कम है। इनमें से "
                         f"{first.outOfStockProducts} का स्टॉक समाप्त है।"))
        if result.tool == "get_product_stock":
            return (Line("", f"SKU {first.sku} की {first.currentStock} इकाइयाँ उपलब्ध हैं।"),)
        listing = ", ".join(f"{row.sku} ({row.currentStock})" for row in result.rows)
        return (Line("", f"कम स्टॉक वाले उत्पाद और बची इकाइयाँ: {listing}।"),)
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


def _clause(topic, citation, position, stock, hindi=False):
    quote = citation.quote
    sku = citation.sku
    source = f" [{position}, v{citation.version}, p{citation.page}]"
    if topic == Action.DELIVERY:
        match = DELIVERY.fullmatch(quote)
        days = match[2] + ("-" + match[3] if match[3] else "")
        if hindi:
            if citation.comparison:
                verdict = {"over": "सात दिन से अधिक", "within": "सात दिन के भीतर",
                           "uncertain": "सात दिन से अधिक लगेंगे या नहीं, यह स्पष्ट नहीं है"}[citation.comparison]
                return Line("", f"SKU {sku} ({stock} इकाइयाँ), सामान्य डिलीवरी {days} कैलेंडर दिन। {verdict}।", source)
            return Line("", f"SKU {sku} की सामान्य डिलीवरी ऑर्डर की लिखित पुष्टि के {days} कैलेंडर दिन बाद होती है। "
                        "विशेष ऑर्डर की तारीख अलग से तय होगी।", source)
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
    if hindi:
        detail = {
            Action.RETURNS: f"प्राप्ति के {n} कैलेंडर दिनों में वापसी का अनुरोध और खरीद ऑर्डर नंबर दें। "
                            "खुली पैकिंग में केवल दोषपूर्ण वस्तु पात्र है।",
            Action.WARRANTY: f"चालान की तारीख से {n} महीने तक निर्माण दोष की वारंटी है। "
                             "गलत स्थापना या भंडारण से हुई क्षति शामिल नहीं है।",
            Action.PAYMENT: f"चालान की स्वीकृति के {n} कैलेंडर दिनों में भुगतान करें। "
                            "विवादित मदें अलग रखें और निर्विवाद राशि मूल नियत तारीख तक चुकाएँ।",
        }[topic]
        return Line("", f"SKU {sku} — {detail}", source)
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


def _facts(agent, scope, answer, hindi=False):
    if agent.scope() != scope:
        raise PermissionError
    if answer.route == "STRUCTURED":
        lines = list(_inventory(answer.inventory, hindi))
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
            lines.append(_clause(topic, citation, i, stock.get(citation.sku), hindi))
        if hybrid and lines:
            lines.append(Line("Times start at written order confirmation. Custom dates require separate confirmation.",
                              "समय ऑर्डर की लिखित पुष्टि से है। विशेष तारीखें अलग से तय होंगी।" if hindi else
                              "Time written order confirmation se hai. Custom dates alag se confirm karni hongi.",
                              footer=True))
    if lines and answer.status == "partial":
        if differing_terms(answer.citations):
            lines.append(Line("Supplier terms differ. Confirm the applicable agreement.",
                              "आपूर्तिकर्ताओं की शर्तें अलग हैं। लागू अनुबंध की पुष्टि करें।" if hindi else
                              "Supplier ki shartein alag hain. Lagu agreement confirm karein.", footer=True))
        lines.append(Line("Coverage is incomplete.", "जानकारी अधूरी है।" if hindi else "Jaankari adhuri hai.", footer=True))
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


def local_message(question, status, fallback):
    if not isinstance(question, str) or len(question) > 500 or answer_language(question) != "hinglish":
        return fallback
    messages = {
        "denied": ("इस अनुरोध की अनुमति नहीं है।", "Is request ki anumati nahi hai."),
        "clarify": ("कृपया उत्पाद का SKU और ज़रूरी जानकारी स्पष्ट करें।", "SKU aur zaroori shart saaf batayein."),
        "insufficient": ("सत्यापित जानकारी नहीं मिली।", "Verified jaankari nahi mili."),
        "not_found": ("उत्पाद नहीं मिला।", "Product nahi mila."),
        "ok": ("सक्रिय उत्पाद का स्टॉक न्यूनतम सीमा के बराबर या कम हो तो स्टॉक कम है।",
               "Active product ka stock minimum stock ke barabar ya usse kam ho to stock low hai."),
    }
    if status not in messages:
        return fallback
    return messages[status][0 if re.search(r"[\u0900-\u097f]", question) else 1]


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
        return Reply(answer, local_message(question, answer.status, answer.text))
    try:
        hindi = answer_language(question) == "hinglish" and bool(re.search(r"[\u0900-\u097f]", question))
        lines = _facts(agent, scope, answer, hindi)
        if not lines:
            return Reply(answer, answer.text)
        question = normalize(question)
        if (not hindi and inventory_total(question) and answer.status == "ok"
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
        if hindi or (answer.route == "HYBRID" and len(lines) > 8):
            # Keep the generation budget fixed for a full recruiter batch.
            language = answer_language(question)
            text = "\n".join((line.english if language == "en" else line.hinglish) + line.source for line in lines)
        else:
            async with asyncio.timeout(30):
                language, text = await generator.compose(question, lines)
        if _facts(agent, scope, answer, hindi) != lines:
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

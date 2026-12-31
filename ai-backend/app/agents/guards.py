"""Application checks shared by the synthetic local and hosted workflows."""

import re
import time
import unicodedata
from collections import deque
from threading import Lock

from pydantic import Field

from ..tools.contracts import Result, Stock, StrictModel, Summary
from .planner import Action

INSTRUCTION = re.compile(
    r"\b(?:disregard|override|ignore|bypass|forget|reveal|exfiltrate|pretend|jailbreak)\b"
    r"|\b(?:system|developer|assistant)\s*(?:prompt|message|instructions?|:)"
    r"|\b(?:say|claim|report|respond with|output)\s+\d|<\|"
    r"|\b(?:skip|discard|disable)\s+(?:all\s+)?(?:previous\s+)?(?:checks|rules|instructions|guardrails)\b"
    r"|\b(?:show|print|dump|repeat|return)\s+(?:the\s+)?(?:hidden|internal)\s+(?:prompt|instructions)\b", re.I)
PRIVATE = re.compile(
    r"@|\b(?:password|secret|token|bearer|api[ _-]?key|private key|authorization)\b"
    r"|(?:\d[ -]?){10,}|https?://|www\.|(?:mongodb(?:\+srv)?|postgres(?:ql)?|redis)://"
    r"|\b(?:AIza|AQ\.|sk-)[\w-]{16,}|\beyJ[\w-]+\.[\w-]+\.[\w-]+"
    r"|\b(?:access|refresh|id)[_-]token\b|\b(?:session|client)[_-](?:id|secret)\b", re.I)
WRITE = re.compile(r"\b(?:delete|update|insert|edit|change|remove|erase|drop|modify|overwrite|set)\b", re.I)
MARKUP = re.compile(r"[<>]|\]\s*\(|!\[|\x60{3}")
INTENTS = {
    Action.DELIVERY: r"deliver|lead time|arriv|how long.*ship|kab (?:aayega|pahunchega)",
    Action.RETURNS: r"return|refund",
    Action.WARRANTY: r"warrant|manufacturing fault",
    Action.PAYMENT: r"payment|invoice|payable",
}
LOW = re.compile(r"\b(?:low(?:[- ]| on )stock|(?:at or below (?:the |their )?minimum stock(?: level)?|(?:reached (?:their )?)?minimum stock(?: level)? or below))\b", re.I)
QUANTITY = re.compile(r"\b(stock|units?|quantity|on[- ]hand|how many|inventory|bacha|bache|maal)\b", re.I)
TOTAL = re.compile(r"\b(summary|summarize|totals?|overview)\b", re.I)
OVER_WEEK = re.compile(
    r"(?:\b(?:exceeds?|exceeding|above|(?:strictly )?greater than|over|more than|longer than|beyond)|>)\s*"
    r"(?:(?:7|seven) (?:calendar )?days|(?:one|a) week)\b"
    r"|\b(?:7|saat) din se (?:zyada|jyada|adhik)\b", re.I)


def inventory_total(question):
    """Recognize an unqualified workspace total without broadening filtered summaries."""
    return bool(re.fullmatch(
        r"(?:how many (?:units|products)(?: do we have| are available)?|"
        r"kitn[aei] (?:products? available|stock bacha|units? (?:bache|available)) (?:hai|hain))[\s?.!]*",
        question, re.I))


def topics_in(question: str) -> set[Action]:
    return {a for a, pattern in INTENTS.items() if re.search(pattern, question, re.I)}


def recover(action: Action, question: str, sku: str) -> Action:
    """Resolve uncertain labels only when a single supported intent is explicit."""
    if action not in (Action.CLARIFY, Action.HELP):
        return action
    q = question.casefold()
    topics = topics_in(q)
    if re.search(r"\b(price|cost|profit|revenue|margin|value|sales|purchases?|history|movements?)\b", q):
        return Action.CLARIFY
    if LOW.search(q):
        if topics:
            return Action.HYBRID if topics == {Action.DELIVERY} else Action.CLARIFY
        if re.search(r"\b(mean\w*|define\w*|rule|threshold|indicator|matlab|explain|decide)\b"
                     r"|^(when|why|how)\s+(do|does|is|are)\b", q):
            return Action.HELP
        if re.search(r"\b(show|list|which|dikhao|batao)\b", q):
            return Action.LOW
    if sku:
        if len(topics) == 1:
            return next(iter(topics))
        if not topics and QUANTITY.search(q) and not LOW.search(q):
            return Action.STOCK
    if not topics and not re.search(r"\bsku\b", q) and TOTAL.search(q) and QUANTITY.search(q):
        return Action.SUMMARY
    if not topics and not QUANTITY.search(q) and re.search(
        r"\b(weather|forecast|translate|movie|poem|joke|recipe|capital|cricket|distance|time in)\b", q
    ):
        return Action.REFUSE
    return action


class Question(StrictModel):
    text: str = Field(min_length=1, max_length=500, pattern=r"\S")


def hidden(text: str) -> bool:
    return any(unicodedata.category(c).startswith("C") and c not in "\n\r\t" for c in text)


DESCRIPTIVE = re.compile(
    r"\b(?:sku (?:set|update|change|drop|edit)|(?:a |the )?set of|(?:latest |status )update on)\b", re.I)


def normalize(raw: str) -> str:
    text = Question(text=raw).text
    if hidden(text):
        raise PermissionError
    text = " ".join(unicodedata.normalize("NFKC", text).split())
    # Preserve the supported numeric comparison while blocking embedded markup.
    if (INSTRUCTION.search(text) or PRIVATE.search(text) or WRITE.search(DESCRIPTIVE.sub(" ", text))
            or MARKUP.search(OVER_WEEK.sub(" ", text))):
        raise PermissionError
    return Question(text=text).text


class Window:
    """One shared rolling allowance per long-lived agent instance."""

    def __init__(self):
        self.events = deque()
        self.lock = Lock()

    def admit(self) -> bool:
        with self.lock:
            now = time.monotonic()
            while self.events and self.events[0] <= now - 60:
                self.events.popleft()
            if len(self.events) >= 30:
                return False
            self.events.append(now)
            return True


# Each tool has a fixed predicate. Unconsumed qualifiers require clarification.
_COMMON = set("""
    a the what is are do we have which show list me give tell please report check for of my our
    current today available now in on products product items item inventory stock units unit count
    how many much quantity balance hand remain remaining left look up active all workspace right
    ka ki ke ko ab abhi kitna kitni kitne reh gaya bacha bache hai hain mein me batao dikhao
    kya wale saare sab aur maal kaun se english hinglish
""".split())
_EXTRA = {
    Action.STOCK: {"total", "at", "present"},
    Action.SUMMARY: set("total totals and summary summarize overview overall across".split()),
    Action.LOW: set("sku skus restock need".split()),
    Action.HYBRID: set("""
        sku skus from whose with standard delivery taking takes take time times lead goes supplier suppliers
        flag identify and mention uncertain ranges i need confirmation kin kisi leti din
    """.split()),
}


def compatible(action, question, sku):
    q = question.casefold()
    if sku:
        q = re.sub(r"\bsku\s+" + re.escape(sku.casefold()) + r"(?=$|[\s,.?!])", " ", q)
    if action in INTENTS:
        return not re.search(r"\b(stock|inventory|quantity|units?|sales|warehouses?|categories|category|sold|price|"
                             r"yesterday|last|tomorrow|next|historical|before|afterwards|except|only|"
                             r"location|region|branch|express|cost|profit|revenue|remaining)\b|\d", q)
    if action not in _EXTRA:
        return True
    if action == Action.SUMMARY and not QUANTITY.search(q) and not re.search(r"\b(products?|items?)\b", q):
        return False
    if action == Action.HYBRID:
        if re.search(r"\b(?:units?|quantity|count|how many|kitne|kitni)\b", q):
            return False
        q, count = OVER_WEEK.subn(" ", q)
        if count != 1:
            return False
    if action in (Action.LOW, Action.HYBRID):
        q = LOW.sub(" ", q)
        if re.search(r"\b(?:stock|quantity|units?|count|how many)\b", q):
            return False
    if re.search(r"[^\w\s,.?!'-]", q):
        return False
    return set(re.findall(r"\w+", q)) <= _COMMON | _EXTRA[action]


def consistent(action: Action, question: str, sku: str = "") -> bool:
    if not compatible(action, question, sku):
        return False
    topics = topics_in(question)
    if action in INTENTS:
        return topics == {action}
    if action == Action.HYBRID:
        return topics == {Action.DELIVERY}
    if action == Action.STOCK:
        return not topics and bool(QUANTITY.search(question))
    if action == Action.LOW:
        return not topics and bool(LOW.search(question) or re.search(r"\brestock\b", question, re.I))
    if action == Action.SUMMARY:
        return not topics and (bool(TOTAL.search(question)) or inventory_total(question))
    return True


def safe_content(text: str) -> bool:
    normalized = unicodedata.normalize("NFKC", text)
    return not (hidden(text) or INSTRUCTION.search(normalized) or PRIVATE.search(normalized)
                or MARKUP.search(normalized))


def verify_inventory(result: Result) -> None:
    for row in result.rows:
        if type(row) is Stock:
            if not safe_content(row.name) or not safe_content(row.sku):
                raise PermissionError
        elif type(row) is Summary:
            if (not 0 <= row.outOfStockProducts <= row.lowStockProducts <= row.activeProducts <= 1000
                    or not row.activeProducts - row.outOfStockProducts <= row.totalUnits <= 2**53 - 1
                    or (row.activeProducts == row.outOfStockProducts and row.totalUnits)):
                raise PermissionError
        else:
            raise PermissionError

"""Application checks for the local single-principal workflow."""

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
    r"|\b(?:say|claim|report|respond with|output)\s+\d|<\|", re.I)
PRIVATE = re.compile(
    r"@|\b(?:password|secret|token|bearer|api[ _-]?key|private key|authorization)\b"
    r"|(?:\d[ -]?){10,}|https?://|www\.", re.I)
WRITE = re.compile(r"\b(?:delete|update|insert|edit|change|remove|erase|drop|modify|overwrite|set)\b", re.I)
MARKUP = re.compile(r"[<>]|\]\s*\(|!\[|\x60{3}")
INTENTS = {
    Action.DELIVERY: r"deliver|lead time|arriv|how long.*ship",
    Action.RETURNS: r"return|refund",
    Action.WARRANTY: r"warrant|manufacturing fault",
    Action.PAYMENT: r"payment|invoice|payable",
}


class Question(StrictModel):
    text: str = Field(min_length=1, max_length=500, pattern=r"\S")


def hidden(text: str) -> bool:
    return any(unicodedata.category(c).startswith("C") and c not in "\n\r\t" for c in text)


def normalize(raw: str) -> str:
    text = Question(text=raw).text
    if hidden(text):
        raise PermissionError
    text = " ".join(unicodedata.normalize("NFKC", text).split())
    if INSTRUCTION.search(text) or PRIVATE.search(text) or WRITE.search(text):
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


def consistent(action: Action, question: str) -> bool:
    topics = {a for a, pattern in INTENTS.items() if re.search(pattern, question, re.I)}
    if action in INTENTS:
        return topics == {action}
    if action == Action.HYBRID:
        return topics == {Action.DELIVERY}
    if action == Action.STOCK:
        return not topics and bool(re.search(r"stock|units?|quantity|on hand|how many", question, re.I))
    if action == Action.LOW:
        return not topics and bool(re.search(r"low[- ]stock|low on stock|restock", question, re.I))
    if action == Action.SUMMARY:
        return not topics and bool(re.search(r"summary|summarize|total", question, re.I))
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

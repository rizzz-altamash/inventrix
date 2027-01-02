"""Extract complete clauses from the controlled synthetic agreement format."""

import re
from typing import Literal

from pydantic import ConfigDict
from pydantic.dataclasses import dataclass

from ..ingestion.registry import Chunk
from .guards import safe_content
from .planner import Action

TOPICS = {
    Action.DELIVERY: ("Delivery schedule", "After confirmation, how long does standard delivery take?"),
    Action.RETURNS: ("Returns", "What is the return window and what are the exclusions?"),
    Action.WARRANTY: ("Warranty", "What manufacturing faults does the warranty cover?"),
    Action.PAYMENT: ("Payment terms", "When is payment due for an accepted invoice?"),
}
DELIVERY = re.compile(
    r"Section (\d+) - Delivery schedule\n\1\.1  Standard delivery\n"
    r"Delivery takes (\d{1,3})(?:-(\d{1,3}))? calendar days from written order confirmation\.\n"
    r"\1\.2  Exception\nThis period excludes custom orders\. "
    r"Their delivery date must be confirmed separately\."
)


def differing_terms(citations):
    """Compare only citations for the same SKU, never unrelated products."""
    terms = {}
    for citation in citations:
        terms.setdefault(citation.sku, set()).add(citation.quote)
    return {code for code, quotes in terms.items() if len(quotes) > 1}


# Only complete, reviewed templates may contribute a quote in this fixture corpus.
CLAUSES = {
    Action.RETURNS: (
        r"\1\.1  Return window\nRequest a return within [1-9]\d{0,2} calendar days of receipt\. "
        r"Include the purchase order number\.\n\1\.2  Exclusions\n"
        r"Opened packaging is eligible only when the item is defective\."),
    Action.WARRANTY: (
        r"\1\.1  Coverage\nManufacturing faults are covered for [1-9]\d{0,2} months from the invoice date\."
        r"\n\1\.2  Exclusions\nDamage from incorrect installation or storage is excluded\."),
    Action.PAYMENT: (
        r"\1\.1  Invoice date\nPayment is due within [1-9]\d{0,2} calendar days of an accepted invoice\."
        r"\n\1\.2  Disputes\nSeparate disputed line items and pay the undisputed balance by the original due date\."),
}


@dataclass(frozen=True, config=ConfigDict(strict=True, extra="forbid"))
class Citation:
    sku: str
    supplier_id: str
    document_id: str
    version: int
    page: int
    chunk_id: str
    quote: str
    comparison: Literal["over", "within", "uncertain"] | None


def extract(chunk: Chunk, sku: str, topic: Action, compare: bool) -> Citation | None:
    if (not chunk.section.endswith(" - " + TOPICS[topic][0]) or not safe_content(chunk.text)
            or not chunk.text.startswith(chunk.section + "\n")):
        return None
    if topic in CLAUSES:
        header = r"Section (\d+) - " + re.escape(TOPICS[topic][0]) + r"\n"
        if not re.fullmatch(header + CLAUSES[topic], chunk.text):
            return None
    comparison = None
    if topic == Action.DELIVERY:
        match = DELIVERY.fullmatch(chunk.text)
        if not match:
            return None
        low = int(match[2])
        high = int(match[3] or match[2])
        if not 0 < low <= high:
            return None
        if compare:
            comparison = "over" if low > 7 else "within" if high <= 7 else "uncertain"
    doc = chunk.document
    return Citation(sku, doc.supplier_id, doc.document_id, doc.version, chunk.page,
                    chunk.chunk_id, chunk.text, comparison)


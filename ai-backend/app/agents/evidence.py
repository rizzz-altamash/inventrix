"""Extract complete clauses from the controlled synthetic agreement format."""

import re
from dataclasses import dataclass
from typing import Literal

from ..ingestion.registry import Chunk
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


@dataclass(frozen=True)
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
    if not chunk.section.endswith(" - " + TOPICS[topic][0]):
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


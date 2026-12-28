"""Only compare explicit order lines, never infer a unit conversion or reserve stock."""

import re

from .document_answers import cite, response
from .document_items import MAX_RESULTS, Item, References
from .providers.generation import answer_language

LINE = re.compile(
    r"(?:sku(?:\s*[:#=]\s*|\s+))?([a-z0-9-]{1,64})"
    r"(?:\s*[:|,]\s*|\s+)(?:qty[: ]*)?([1-9]\d{0,8})\s+units?\.?", re.I | re.ASCII)


def order_lines(files, question):
    # Multiple files might be revisions. Require one unambiguous order and unit basis.
    if len(files) != 1 or re.search(r"\d|\b(?:boxes|packs|kg|cases|pieces|except|only|partial)\b", question, re.I):
        return None
    items, quantities = [], {}
    for row in files[0]:
        for raw in row["quote"].splitlines():
            line = raw.strip()
            if not line or re.fullmatch(r"(?:purchase )?order:?|sku\s*\|\s*(?:qty|quantity)", line, re.I):
                continue
            match = LINE.fullmatch(line)
            if not match:
                return None
            sku, units = match.groups()
            sku = sku.upper()
            labeled = re.match(r"sku(?:\s|[:#=])", line, re.I)
            if not labeled and not (re.search("[A-Z]", sku) and re.search("[0-9]", sku)):
                return None
            if sku in quantities or len(items) >= MAX_RESULTS or not re.search("[A-Z0-9]", sku):
                return None
            quantities[sku] = int(units)
            items.append(Item(sku, "", row))
    return (References(tuple(items), False), quantities) if items else None


def fulfil(question, refs, quantities, result):
    hindi = answer_language(question) == "hinglish"
    stock = {row.sku: row.currentStock for row in result.rows}
    if result.status != "ok" or stock.keys() != quantities.keys() or len(result.rows) != len(stock):
        return response("Har SKU ka stock verify nahi hua." if hindi else
                        "Could not verify every SKU. Confirm the order lines.", status="partial")
    sufficient = all(stock[sku] >= units for sku, units in quantities.items())
    if hindi:
        title = "Synced stock kaafi hai." if sufficient else "Synced stock kam hai."
    else:
        title = "Synced stock is sufficient." if sufficient else "Insufficient synced stock."
    sources, lines = [], [title]
    for item in refs.items:
        sku = item.sku
        lines.append(f"{sku} — {quantities[sku]} units requested, {stock[sku]} units in stock" +
                     cite(sources, item.source))
    return response("\n".join(lines), sources, retrieved=result.retrieved_at.isoformat().replace("+00:00", "Z"))

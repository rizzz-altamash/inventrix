"""Extract bounded, literal lookup keys only from authorized upload evidence."""

import re
from dataclasses import dataclass

MAX_ITEMS = 64
MAX_RESULTS = 10
# A hyphen belongs to the code. It is never a separator after the SKU label.
TOKEN = re.compile(
    r"(?<![\w-])(?:(?P<label>sku(?:\s*[:#=]\s*|\s+))[\[(\"']?)?"
    r"(?P<value>[a-zA-Z0-9-]{1,64})(?![\w-])", re.I | re.ASCII)
HEADER = {"sku", "code", "item", "product", "description", "name", "qty", "quantity", "product name"}
IGNORE = {"IS", "AND", "FOR", "NUMBER", "CODE", "SKU", "PRODUCT", "DESCRIPTION", "NAME", "QTY"}
QUANTITY = re.compile(r"(?:\s*[:|,]\s*|\s+)(?:qty[: ]*)?\d+\s*(?:units?|pcs?|pieces?)\s*$", re.I)


@dataclass(frozen=True)
class Item:
    sku: str | None
    name: str
    source: dict
    ambiguous: bool = False


@dataclass(frozen=True)
class References:
    items: tuple[Item, ...]
    truncated: bool


def normalize_name(text):
    return " ".join(text.split()).lower()


def description(text):
    text = QUANTITY.sub("", text.strip(" \t.,:;!?()[]{}\"'|"))
    text = re.sub(r"^(?:product(?: name)?|item|name|description)\s*:\s*", "", text, flags=re.I)
    return normalize_name(text.strip(" \t.,:;!?()[]{}\"'|"))


def identifiers(text):
    for match in TOKEN.finditer(text):
        code = match["value"].upper()
        labeled = match["label"] and code not in IGNORE
        if labeled or (len(code) >= 3 and re.search("[A-Z]", code) and re.search("[0-9]", code)):
            yield match, code


def line_items(line, row):
    # Treat a table row as a unit. Never run name fallback on a sibling SKU cell.
    cells = [cell.strip() for cell in re.split(r"[|\t]", line) if cell.strip()]
    if not cells:
        return
    codes = list(identifiers(line))
    if codes:
        # Separate neighboring descriptions only when every segment has its own ID.
        parts = re.split(r",\s*|\s+(?:and|&)\s+", line, flags=re.I)
        if len(parts) > 1 and all(any(identifiers(part)) for part in parts):
            for part in parts:
                yield from line_items(part, row)
            return
        unique = dict.fromkeys(code for _, code in codes)
        remainder = line
        for match, _ in reversed(codes):
            remainder = remainder[:match.start()] + " " + remainder[match.end():]
        fields = [description(cell) for cell in re.split(r"[|\t]", remainder)]
        fields = [field for field in fields if field and field not in HEADER
                  and not re.fullmatch(r"(?:qty[: ]*)?\d+(?:\s*(?:units?|pcs?))?|and|&|/", field)]
        name = " ".join(fields)
        # Never assign one shared description to several distinct SKUs.
        for code in unique:
            yield Item(code, name, row, bool(name and len(unique) > 1))
        return
    if re.search(r"\bsku\b", line, re.I):
        return
    fields = [description(cell) for cell in cells]
    names = [name for name in fields if name not in HEADER and re.search(r"[^\W\d_]", name)
             and not re.fullmatch(r"\d+\s*(?:units?|pcs?)", name)]
    if len(names) == 1 and 3 <= len(names[0]) <= 100:
        yield Item(None, names[0], row)


def item_lines(group):
    """A recognized table header applies only to rows on the same physical page."""
    header = None
    for row in group:
        for line in row["quote"].splitlines():
            if "|" not in line and "\t" not in line:
                header = None
                for unit in re.split(r";|(?<=[.!?])\s+", line):
                    yield row, unit
                continue
            cells = [part.strip() for part in re.split(r"[|\t]", line.strip().strip("|"))]
            labels = [normalize_name(cell) for cell in cells]
            names = [i for i, label in enumerate(labels) if label in {"name", "item", "product", "product name", "description"}]
            if labels.count("sku") == 1 and len(names) == 1:
                header = row["page"], len(cells), labels.index("sku"), names[0]
                continue
            if header and header[:2] == (row["page"], len(cells)):
                sku, name = cells[header[2]], cells[header[3]]
                if re.fullmatch(r"[A-Za-z0-9-]{1,64}", sku):
                    yield row, f"SKU: {sku} | {name}"
                    continue
            yield row, line


def extract(files):
    codes, names, seen = [], [], set()
    truncated = False
    for group in files:
        for row, line in item_lines(group):
            for item in line_items(line, row):
                key = item.sku, item.name, item.ambiguous, row["document"], row["page"]
                if key in seen:
                    continue
                target = codes if item.sku else names
                if len(target) == MAX_ITEMS:
                    truncated = True
                    continue
                seen.add(key)
                target.append(item)
    # Prose at the beginning of a document must not crowd out explicit identifiers.
    selected = codes + names
    return References(tuple(selected[:MAX_ITEMS]), truncated or len(selected) > MAX_ITEMS)

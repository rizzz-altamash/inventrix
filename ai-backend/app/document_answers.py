"""Bounded answers over complete, authorized uploads and verified stock rows."""

import re
from collections import defaultdict

from .agents.guards import safe_content
from .providers.generation import answer_language

FILES = re.compile(r"\b(?:pdfs?|files?|documents?|attachments?|uploaded|attached)\b", re.I)
COUNT = re.compile(r"\b(?:how many|number of|count|kitn[aei]|list|which|names?|kaun|kon)\b", re.I)
SUMMARY = re.compile(r"\b(?:summari[sz]\w*|summary|summaries|overview|main points?|highlights?|"
                     r"key (?:points?|details|takeaways)|saar|short mein|brief|gist|what (?:is|are) .*about)\b", re.I)
STOCK = re.compile(r"\b(?:inventory|stocks?|warehouse|available|availability|uplabdh|bacha|bache)\b", re.I)
SKU = re.compile(r"\bsku(?:\s*[:#-]\s*|\s+)([a-z0-9-]{1,64})\b", re.I)
WORD = re.compile(r"[\w-]+")


def intent(question, has_grant):
    if has_grant and STOCK.search(question):
        return "compare"
    if SUMMARY.search(question) or (FILES.search(question) and re.search(
            r"\b(what(?:'s| is) (?:in|inside)|what do .* (?:say|contain)|kya (?:hai|likha)|"
            r"ke (?:baare|bare) (?:mein|me) batao)\b", question, re.I)):
        return "summary"
    if FILES.search(question) and COUNT.search(question) and not re.search(
            r"\b(?:items?|pages?|products?|units?|days?|months?|skus?|suppliers?|terms?|prices?|mentions?|contains?|covers?|says?)\b",
            question, re.I):
        return "files"
    return None


def response(text, sources=(), status="ok", products=(), retrieved=None):
    return dict(text=text, status=status, products=products, retrieved=retrieved,
                sources=[{k: v for k, v in source.items() if k != "expires"} for source in sources])


def cite(sources, row):
    if row not in sources:
        sources.append(row)
    return f" [{sources.index(row) + 1}, p{row['page']}]"


def describe(question, files):
    count = len(files)
    title = (f"Is chat mein {count} PDF attached {'hai' if count == 1 else 'hain'}." if answer_language(question) == "hinglish"
             else f"{count} PDF{'s' if count != 1 else ''} attached to this chat.")
    return response("\n".join([title, *(f"- {group[0]['filename']}" for group in files)]))


def highlights(group):
    """Select distinct substantive sentences across the document in reading order."""
    candidates = []
    seen = set()
    for row in group:
        text = row["quote"].strip()
        units = re.split(r"(?<=[.!?])\s+", text)
        if len(units) == 1 and len(text) > 350:
            units = text.splitlines()
        for part in units:
            unit = " ".join(part.split())
            if not unit or unit.casefold() in seen:
                continue
            seen.add(unit.casefold())
            score = min(len(unit.split()), 16) + 5 * bool(re.search(r"\d", unit))
            if len(unit) > 350 or re.search(r"\bpage \d+ of \d+\b", unit, re.I):
                score -= 8
            candidates.append((score, unit, row))
    # Spread the bullets across sections instead of returning three near-identical hits.
    n = min(3, len(candidates))
    for i in range(n):
        section = candidates[i * len(candidates) // n:(i + 1) * len(candidates) // n]
        _, unit, row = max(section, key=lambda candidate: candidate[0])
        yield unit, row


def summarize(question, files):
    lines = ["PDF ki mukhya baatein" if answer_language(question) == "hinglish" else "PDF highlights"]
    sources = []
    for group in files:
        lines.append("\n" + group[0]["filename"])
        for unit, row in highlights(group):
            lines.append("- " + unit + cite(sources, row))
    return response("\n".join(lines), sources)


def mentions(files, products):
    """Resolve labeled SKUs, standalone codes and exact names. Never infer similar names."""
    codes = defaultdict(list)
    names = defaultdict(list)
    for product in products:
        codes[product.sku].append(product)
        name = " ".join(product.name.casefold().split())
        if len(name) >= 3 and WORD.search(name):
            names[name].append(product)
    longest = max(map(len, names), default=0)
    for group in files:
        for row in group:
            text = " ".join(row["quote"].casefold().split())
            for match in SKU.finditer(text):
                code = match[1].upper()
                if code not in {"IS", "AND", "FOR", "NUMBER", "CODE"}:
                    yield code, codes.get(code, []), row
            for token in WORD.finditer(text):
                code = token[0].upper()
                if code in codes and len(code) >= 3 and re.search(r"[A-Z]", code) and re.search(r"\d", code):
                    yield code, codes[code], row
            # The longest exact name at a position wins, e.g. "Blue pen XL" over "Blue pen".
            end = 0
            tokens = list(WORD.finditer(text))
            for i, token in enumerate(tokens):
                if token.start() < end:
                    continue
                name = None
                for j in range(i, len(tokens)):
                    if tokens[j].end() - token.start() > longest:
                        break
                    candidate = text[token.start():tokens[j].end()]
                    if candidate in names:
                        name = candidate
                        end = tokens[j].end()
                if name:
                    yield name, names[name], row


def compare(question, files, result):
    hindi = answer_language(question) == "hinglish"
    if result.status != "ok":
        return response("I could not verify the full inventory. Ask about a specific SKU.",
                        status="partial")
    sources, lines, products = [], [], []
    seen = set()
    partial = False
    for label, matches, row in mentions(files, result.rows):
        product = matches[0] if len(matches) == 1 else None
        key = product.sku if product else label
        if key in seen:
            continue
        if len(lines) >= 10:
            partial = True
            lines.append("Showing the first 10 matches.")
            break
        seen.add(key)
        if product is None:
            partial = True
            reason = "ambiguous product name or code" if matches else "no active SKU match"
            if hindi:
                reason = "ek se zyada matches mile" if matches else "active SKU nahi mila"
            lines.append(f"{label} — {reason}" + cite(sources, row))
            continue
        if not safe_content(product.name) or not safe_content(product.sku):
            raise PermissionError
        products.append(product)
        if hindi:
            status = "stock mein hai" if product.currentStock else "stock khatam hai"
        else:
            status = "in stock" if product.currentStock else "out of stock"
        lines.append(f"{product.name} (SKU {product.sku}) — {status}, {product.currentStock} units"
                     + cite(sources, row))
    if not lines:
        return response("I couldn't verify any exact SKU or product name in the attached PDFs. "
                        "Please provide a SKU to check stock.", status="insufficient")
    title = "Synced inventory se exact matches" if hindi else "Synced inventory · exact SKU or name matches"
    return response("\n".join([title, *lines]), sources, "partial" if partial else "ok", products,
                    result.retrieved_at.isoformat().replace("+00:00", "Z"))

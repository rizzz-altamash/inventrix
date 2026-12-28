"""Bounded answers over complete, authorized uploads and verified stock rows."""

import re
from collections import defaultdict

from .agents.guards import safe_content
from .document_items import MAX_RESULTS, References, extract, normalize_name
from .providers.generation import answer_language

FILES = re.compile(r"\b(?:pdfs?|files?|documents?|attachments?|uploaded|attached)\b", re.I)
COUNT = re.compile(r"\b(?:how many|number of|count|kitn[aei]|list|which|names?|kaun|kon)\b", re.I)
SUMMARY = re.compile(r"\b(?:summari[sz]\w*|summary|summaries|overview|main points?|highlights?|"
                     r"key (?:points?|details|takeaways)|saar|short mein|brief|gist|what (?:is|are) .*about)\b", re.I)
STOCK = re.compile(r"\b(?:inventory|stocks?|warehouse|available|availability|uplabdh|bacha|bache)\b", re.I)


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


def compare(question, files, result):
    hindi = answer_language(question) == "hinglish"
    if result.status != "ok":
        return response("I could not verify all candidate rows. Ask about a specific SKU.", status="partial")
    refs = files if isinstance(files, References) else extract(files)
    codes, names = defaultdict(list), defaultdict(list)
    for product in result.rows:
        codes[product.sku].append(product)
        names[normalize_name(product.name)].append(product)

    # Group repeated references by resolved identity, retaining distinct page evidence.
    groups = {}
    unresolved = False
    for item in refs.items:
        matches = codes[item.sku] if item.sku else names[item.name]
        if not item.sku and not matches:
            unresolved = True
            continue
        product = matches[0] if len(matches) == 1 else None
        key = item.sku or (product.sku if product else item.name)
        reason = None
        if item.ambiguous:
            reason = "ambiguous SKU references"
        elif not matches:
            reason = "active SKU nahi mila" if hindi else "no active SKU match"
        elif not product:
            reason = "ek se zyada matches mile" if hindi else "ambiguous product name or code"
        elif item.sku and item.name and normalize_name(product.name) != item.name:
            reason = "SKU aur naam alag hain" if hindi else "SKU and description disagree"
        entry = groups.setdefault(key, {"product": product, "reason": reason, "pages": []})
        if reason:
            entry["reason"] = reason
        if item.source not in entry["pages"]:
            entry["pages"].append(item.source)

    sources, lines, products = [], [], []
    limited = refs.truncated
    partial = unresolved
    for key, entry in groups.items():
        if not safe_content(key):
            raise PermissionError
        if len(lines) == MAX_RESULTS:
            limited = True
            break
        row = entry["pages"][0]
        product = entry["product"]
        if entry["reason"]:
            partial = True
            lines.append(f"{key} — {entry['reason']}. Confirm the SKU." + cite(sources, row))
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
        if limited:
            return response("Too many possible references. Please specify a SKU.", status="partial")
        return response("I couldn't verify any exact SKU or product name in the attached PDFs. "
                        "Please provide a SKU to check stock.", status="insufficient")
    for i, entry in enumerate(groups.values()):
        if i >= len(lines):
            break
        for row in entry["pages"][1:]:
            if row not in sources and len(sources) == MAX_RESULTS:
                limited = True
                break
            lines[i] += cite(sources, row)
    if limited or unresolved:
        lines.append("Coverage is incomplete. Check individual SKUs for omitted items.")
    title = "Synced inventory se tulna" if hindi else "Synced inventory · PDF comparison"
    return response("\n".join([title, *lines]), sources, "partial" if partial or limited else "ok", products,
                    result.retrieved_at.isoformat().replace("+00:00", "Z"))

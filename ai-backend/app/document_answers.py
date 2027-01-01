"""Bounded answers over complete, authorized uploads and verified stock rows."""

import re
from collections import defaultdict

from .agents.guards import safe_content
from .document_items import MAX_RESULTS, References, extract, normalize_name
from .document_intent import TOPICS, VOCAB, constraints, intent, terms, topics, words
from .providers.generation import answer_language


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


def clauses(group):
    """Associate a heading and adjacent qualifications with their original page."""
    for row in group:
        active = set()
        heading = ""
        for line in row["quote"].splitlines():
            for sentence in re.split(r"(?<=[.!?])\s+", line.strip()):
                if not sentence:
                    continue
                labels = topics(sentence)
                primary = labels - {"exceptions"}
                if labels and not re.search(r"\d", sentence) and words(sentence) <= (
                        VOCAB.keys() | {"conditions", "terms", "policy", "the", "and", "of", "time"}):
                    heading = sentence
                    active = labels
                    continue
                if primary:
                    if not active & primary:
                        heading = ""
                    active = primary
                elif re.match(r"^(?:section\s+\d|[A-Z][A-Z ]+:?$)", sentence):
                    active = set()
                    heading = ""
                if labels or active:
                    yield labels | active, (heading + "\n" + sentence if heading else sentence), row
                    heading = ""


def summarize(question, files):
    hindi = answer_language(question) == "hinglish"
    requested = topics(question)
    if not requested and re.search(r"\bonly\b", question, re.I):
        return response("Is topic ka verified summary nahi mila." if hindi else
                        "Insufficient evidence for this specific topic.", status="insufficient")
    required = constraints(question) if requested else set()
    lines = ["PDF ki mukhya baatein (original text)" if hindi else "PDF highlights (original text)"]
    sources = []
    partial = False
    limited = False
    remaining = 9000
    for group in files:
        lines.append("\n" + group[0]["filename"])
        covered = set()
        candidates = clauses(group) if requested else ((set(), unit, row) for unit, row in highlights(group))
        if required:
            candidates = [(labels, unit, row) for labels, unit, row in candidates
                          if required <= terms(unit)]
        for labels, unit, row in candidates:
            if requested and not labels & requested:
                continue
            if (row not in sources and len(sources) >= MAX_RESULTS) or len(unit) + 20 > remaining:
                limited = True
                continue
            remaining -= len(unit) + 20
            covered.update(labels)
            lines.append("- " + unit + cite(sources, row))
        if requested and any(row not in sources for row in group):
            limited = True
        for topic in TOPICS:
            if topic in requested - covered:
                partial = True
                lines.append(f"{topic.title()} ke liye paryapt saboot nahi mila." if hindi else
                             f"Insufficient evidence for {topic}.")
    if limited:
        lines.append("Kuch hisse chhoot gaye hain." if hindi else "Coverage is incomplete.")
    status = "insufficient" if not sources else "partial" if partial or limited else "ok"
    return response("\n".join(lines), sources, status)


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
    cited = []
    excluded = []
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
            cited.append(entry)
            lines.append(f"{key} — {entry['reason']}. Confirm the SKU." + cite(sources, row))
            continue
        if not safe_content(product.name) or not safe_content(product.sku):
            raise PermissionError
        if re.search(r"\blow\b", question, re.I):
            if product.currentStock > product.minimumStock:
                excluded.append(row)
                continue
            status = "stock kam hai" if hindi else "low stock"
        elif hindi:
            status = "stock mein hai" if product.currentStock else "stock khatam hai"
        else:
            status = "in stock" if product.currentStock else "out of stock"
        products.append(product)
        cited.append(entry)
        lines.append(f"{product.name} (SKU {product.sku}) — {status}, {product.currentStock} units"
                     + cite(sources, row))
    if not lines and excluded and not (limited or unresolved):
        message = "Verified products mein low stock nahi hai." if hindi else "No verified product is low on stock."
        for row in excluded[:MAX_RESULTS]:
            if row not in sources:
                message += cite(sources, row)
        return response(message, sources, "partial" if len(excluded) > MAX_RESULTS else "ok")
    if not lines:
        if limited:
            return response("Too many possible references. Please specify a SKU.", status="partial")
        return response("I couldn't verify any exact SKU or product name in the attached PDFs. "
                        "Please provide a SKU to check stock.", status="insufficient")
    for i, entry in enumerate(cited):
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

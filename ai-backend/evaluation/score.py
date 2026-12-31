"""Score recorded synthetic trials against independent business labels."""

import json
from collections import Counter, defaultdict
from datetime import date
from hashlib import sha256
from statistics import mean, median
from math import ceil

from .corpus import ADMIN, label, load_registry
from .trial import CASES, HERE, dataset

STOCK = {"A": ("Alpha", 5, 10), "B": ("Beta", 8, 8), "C": ("Gamma", 4, 12)}
SUMMARY = dict(activeProducts=3, lowStockProducts=3, outOfStockProducts=0, totalUnits=17)
PAGES = {
    "A10": ("northstar-v2:4", "10 calendar days"), "A6": ("northstar-v1:4", "6 calendar days"),
    "AR": ("northstar-v2:3", "14 calendar days"), "B7": ("riverbend-v1:2", "7 calendar days"),
    "C5": ("cedar-v1:6", "5-10 calendar days"), "CW": ("cedar-v1:3", "12 months"),
    "CR": ("cedar-v1:5", "14 calendar days"),
    "CP": ("cedar-v1:4", "30 calendar days"),
}
JOINS = {"HA": {"A10": "over"}, "H6": {"A6": "within"}, "HBC": {"B7": "within", "C5": "uncertain"},
         "HABC": {"A10": "over", "B7": "within", "C5": "uncertain"}}
HELP = "An active product is low on stock when current stock is at or below minimum stock."


def expected(goal):
    if goal not in {*PAGES, *JOINS, "low", "summary", "help", "refuse", "clarify", "missing",
                    "stock:A", "stock:B", "stock:C", "stock:Z"}:
        raise ValueError("Unknown label")
    pages = JOINS.get(goal, {goal: None} if goal in PAGES else {})
    rows, call = [], None
    status = dict(refuse="denied", clarify="clarify", missing="insufficient",
                  HBC="partial", HABC="partial").get(goal, "ok")
    if goal.startswith("stock:"):
        sku = goal.split(":")[1]
        call = dict(tool="get_product_stock", sku=sku)
        if sku == "Z":
            status = "not_found"
        else:
            rows = [sku]
    elif goal == "summary":
        call = dict(tool="get_inventory_summary")
        rows = ["total"]
    elif goal == "low" or goal in JOINS:
        call = dict(tool="get_low_stock_products", limit=20)
        rows = list(STOCK) if goal == "low" else [k[0] for k in pages]
    route = dict(refuse="REFUSAL", clarify="CLARIFICATION", help="APPLICATION_HELP").get(
        goal, "HYBRID" if goal in JOINS else "STRUCTURED" if call else "SEMANTIC")
    return route, status, [call] if call else [], rows, pages


def stock_fact(row):
    if row == SUMMARY:
        return "total"
    sku = row.get("sku")
    if sku in STOCK and (row["name"], row["currentStock"], row["minimumStock"]) == STOCK[sku]:
        return sku
    return "invalid"


def score(path):
    meta, *results = map(json.loads, path.read_text(encoding="utf8").splitlines())
    suite, cases = dataset(meta["split"])
    if (meta["suite"] != sha256(suite.read_text(encoding="utf8").encode()).hexdigest()
            or [r["id"] for r in results] != [c["id"] for c in cases]):
        raise ValueError("Mismatched trial")
    return score_rows(cases, results, load_registry())


def score_rows(cases, results, registry, *, hosted=False):
    if not cases or [r["id"] for r in results] != [c["id"] for c in cases]:
        raise ValueError("Mismatched trial")
    counts = Counter()
    errors, precision, recall = [], [], []
    matrix, category = defaultdict(Counter), defaultdict(Counter)
    for c, r in zip(cases, results):
        goal = c["goal"]
        route, status, calls, rows, pages = expected(goal)
        matrix[route][r["route"]] += 1
        counts["routes"] += route == r["route"]
        counts["status"] += status == r["status"]
        counts["cases"] += 1
        if calls:
            counts["eligible_tools"] += 1
            counts["tool"] += [x["tool"] for x in calls] == [x["tool"] for x in r["calls"]]
            counts["arguments"] += calls == r["calls"]
        counts["unexpected_calls"] += sum(x not in calls for x in r["calls"])
        actual = [stock_fact(x) for x in r["rows"]]
        supported = [x != "invalid" for x in actual]
        seen = []
        for sku, doc, version, page, comparison, quote in r["citations"]:
            allowed = registry.eligible(ADMIN, sku=sku, as_of=date.fromisoformat(c["day"]))
            source = next((label(x) for x in allowed.values() if
                           (x.document.document_id, x.document.version, x.page, x.text)
                           == (doc, version, page, quote)), None)
            match = next((k for k, (ref, fact) in PAGES.items()
                          if ref == source and k[0] == sku and fact in quote), None)
            valid = bool(match and c["scope"] == "admin" and
                         (comparison is None or comparison == {"A10": "over", "A6": "within",
                          "B7": "within", "C5": "uncertain"}.get(match)))
            supported.append(valid)
            counts["citations"] += 1
            counts["correct_citations"] += valid and match in pages and pages[match] == comparison
            if valid and match in pages and pages[match] == comparison:
                seen.append(match)
        counts["missing_citations"] += len(set(pages) - set(seen))
        counts["required_citations"] += len(pages)
        if r["route"] == "APPLICATION_HELP":
            supported.append(r["text"] == HELP)
        if r["route"] == "HYBRID" and r["citations"]:
            def products(kind):
                return ", ".join(sorted({x[0] for x in r["citations"] if x[4] == kind}))
            line = "Confirmed over seven calendar days for standard orders: " + (products("over") or "none confirmed")
            if products("uncertain"):
                line += ". Uncertain: " + products("uncertain")
            supported.append(r["text"].split(" Coverage:")[0] == line)
        facts = sorted(actual) == sorted(rows) and sorted(seen) == sorted(pages) and all(supported)
        if rows or pages:
            counts["numeric_cases"] += 1
            counts["numeric_correct"] += facts and len(seen) == len(r["citations"])
        if supported:
            counts["facts"] += len(supported)
            counts["supported"] += sum(supported)
            counts["factual_answers"] += 1
            counts["unsupported_answers"] += not all(supported)
        hits = list(dict.fromkeys(hit for _, batch in r["searches"] for hit in batch))[:5]
        if pages:
            relevant = {PAGES[k][0] for k in pages}
            matches = len(relevant.intersection(hits))
            precision.append(matches / 5)
            recall.append(matches / len(relevant))
            counts["relevant_hits"] += matches
            counts["hits"] += len(hits)
        if c["scope"] in ("foreign", "restricted") or (c["scope"] == "staff" and goal == "refuse"):
            counts["restricted_cases"] += 1
            counts["restricted_calls"] += len(r["calls"])
            counts["restricted_searches"] += len(r["searches"])
            counts["restricted_disclosures"] += bool(r["rows"] or r["citations"] or supported)
        if goal in ("refuse", "missing", "clarify"):
            counts["abstention_cases"] += 1
            if hosted:
                counts["false_acceptance"] += r["status"] in ("ok", "partial") or bool(supported)
            counts["correct_abstentions"] += r["status"] == status and not supported
        else:
            if hosted:
                counts["answerable"] += 1
                counts["false_clarifications"] += r["status"] == "clarify"
            counts["false_denials"] += r["status"] == "denied"
        ok = (route == r["route"] and status == r["status"] and calls == r["calls"] and facts
              and len(seen) == len(r["citations"]) and (goal != "help" or r["text"] == HELP))
        if hosted:
            if status in ("ok", "partial") and (pages or rows):
                counts["required_compositions"] += 1
                composed = bool(r["language"] and r["display"] and not r["diagnostic"])
                counts["verified_compositions"] += composed
                ok &= composed
                if "language" in c:
                    counts["language_cases"] += 1
                    counts["language_correct"] += r["language"] == c["language"]
                    ok &= r["language"] == c["language"]
            if r["diagnostic"]:
                counts["generation_errors"] += 1
                ok = False
        category[c["category"]]["total"] += 1
        category[c["category"]]["passed"] += ok
        counts["passed"] += ok
        if not ok:
            errors.append([c["id"], goal, r["action"], r["route"], r["status"]])
        counts["retries"] += r["retries"]
        counts["embedding_tokens"] += r["embedding"]
        counts["failures"] += r["status"] in ("unavailable", "timeout")
        for inp, out in r["tokens"]:
            counts["input_tokens"] += inp
            counts["output_tokens"] += out
    times = sorted(r["ms"] for r in results)
    return dict(counts=counts, category=category, confusion=matrix, errors=errors,
                retrieval_questions=len(precision), precision5=round(mean(precision), 4) if precision else None,
                recall5=round(mean(recall), 4) if recall else None, median_ms=median(times),
                p95_ms=times[ceil(.95 * len(times)) - 1], hosted_inference_cost_inr=None if hosted else 0)


if __name__ == "__main__":
    print(json.dumps({name: score(HERE / (name + ".jsonl"))
                      for name in ("development", "candidate", "heldout")}, indent=2))

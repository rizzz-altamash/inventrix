"""Metrics and calibration for Gemini retrieval and historical reports."""

from pathlib import Path
from statistics import mean

CASES = Path(__file__).with_name("cases.json")
GRID = tuple(i / 20 for i in range(2, 19))


def metrics(rows, cutoff):
    precision, recall, reciprocal, abstain = [], [], [], []
    for row in rows:
        expected = set(row["expected"])
        pages = list(dict.fromkeys(page for page, score in row["hits"] if score >= cutoff))[:5]
        if not expected:
            abstain.append(int(not pages))
            continue
        matched = expected.intersection(pages)
        precision.append(len(matched) / 5)
        recall.append(len(matched) / len(expected))
        reciprocal.append(next((1 / i for i, page in enumerate(pages, 1) if page in expected), 0))
    return {
        "answerable": len(recall), "unanswerable": len(abstain),
        "precision_at_5": mean(precision), "recall_at_5": mean(recall),
        "mrr_at_5": mean(reciprocal), "correct_abstentions": sum(abstain),
        "abstention_rate": mean(abstain),
    }


def calibrate(development):
    def objective(t):
        result = metrics(development, t)
        return result["recall_at_5"] + result["abstention_rate"], result["mrr_at_5"], t
    return max(GRID, key=objective)

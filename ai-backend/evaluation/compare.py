"""Compare paired synthetic traces without changing the original reports."""

import json

from .score import HERE, score
from .trial import dataset

HINGLISH = {"r002", "r007", "r010", "r012", "r015", "r019", "r022", "r027", "r033", "r047"}


def read(name):
    return [json.loads(line) for line in (HERE / f"{name}.jsonl").read_bytes().splitlines()]


def compare(before, after):
    left, *original = read(before)
    right, *candidate = read(after)
    for field in ("split", "suite", "prompt", "corpus", "encoder"):
        if left[field] != right[field]:
            raise ValueError(f"Different {field}")
    _, cases = dataset(left["split"])
    ids = [c["id"] for c in cases]
    if any([r["id"] for r in run] != ids for run in (original, candidate)):
        raise ValueError("Cases must be paired in order")
    reports = [score(HERE / f"{name}.jsonl") for name in (before, after)]
    old, new = [{row[0] for row in report["errors"]} for report in reports]
    change = {
        "recovered": sorted(old - new), "regressed": sorted(new - old),
        "still_failing": sorted(old & new),
        "planner_changes": [a["id"] for a, b in zip(original, candidate) if a["action"] != b["action"]],
        "before": reports[0], "after": reports[1],
    }
    if left["split"] == "fresh":
        change["hinglish"] = dict(total=len(HINGLISH), before=len(HINGLISH - old), after=len(HINGLISH - new))
    return change


def repeated():
    def records(name):
        return [{k: v for k, v in r.items() if k != "ms"} for r in read(name)[1:]]
    a, b = records("fresh_after"), records("fresh_repeat")
    return len(a) == 50 and a == b


def report():
    return {
        "development_first_attempt": compare("candidate", "round2_dev"),
        "development": compare("candidate", "round2_final"),
        "regression": compare("heldout", "round2_regression"),
        "fresh": compare("fresh_before", "fresh_after"),
        "repeat_matches_excluding_time": repeated(),
    }


if __name__ == "__main__":
    print(json.dumps(report(), indent=2))

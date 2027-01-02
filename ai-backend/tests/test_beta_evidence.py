"""Frozen supplemental attachment cases, independent of the graph trial fixtures."""

from time import time
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.uploads import compose, refine
from tests.test_uploads import selection


@pytest.mark.anyio
@pytest.mark.parametrize("question,quotes,status", [
    ("What is the delivery timeline?", ["Delivery takes 12 days.", "Delivery takes 18 days."], "partial"),
    ("What are the warranty terms?", ["Warranty lasts twelve months.", "Warranty lasts six months."], "partial"),
    ("Show payment terms", ["Payment due in 21 days.", "Payment due in 35 days."], "partial"),
    ("What is the return window?", ["Returns allowed within 8 days.", "Returns prohibited."], "partial"),
    ("What is the delivery schedule for Jaipur?", ["Delivery in Pune takes 5 days."], "insufficient"),
    ("What is the delivery schedule?", ["Delivery takes 9 working days."], "ok"),
    ("What is the lead time?", ["Delivery takes 3 days.", "Delivery takes 3 days."], "ok"),
    ("What is the delivery time?", ["Delivery takes 4 days unless stock is unavailable.",
                                    "Custom delivery takes 9 days."], "partial"),
])
async def test_attachment_holdout(question, quotes, status):
    rows = [dict(document=str(i), chunk=str(i), page=1, quote=text, expires=time() + 60)
            for i, text in enumerate(quotes)]
    planner = SimpleNamespace(request=AsyncMock(return_value=selection(list(range(len(rows))))))
    result = await compose(planner, question, rows, [[row] for row in rows])
    assert result["status"] == status
    assert [s["quote"] for s in result["sources"]] == ([] if status == "insufficient" else quotes)


def test_refinement_rescues_matching_exception_within_original_budget():
    rows = [dict(document="a", chunk=str(i), quote=t) for i, t in enumerate([
        "Delivery takes 7 days.", "Billing terms.", "Except for custom shipments, delivery takes 10 days."])]
    assert refine("What is the delivery timeline?", rows[:2], [rows]) == [rows[0], rows[2]]

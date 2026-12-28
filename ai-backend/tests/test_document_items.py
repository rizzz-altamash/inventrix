"""Phase 2G matching fixtures use synthetic inventory and upload evidence."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest

from app.document_answers import compare
from app.document_items import MAX_ITEMS, extract
from app.tools.contracts import Result, Stock


def stock(sku="SKU-100", name="Blue Pen", units=7):
    return Stock(sku=sku, name=name, currentStock=units, minimumStock=1)


def page(quote, number=1, supplier="north"):
    return dict(quote=quote, page=number, document=supplier, filename=supplier + ".pdf")


def answer(text, *products):
    result = Result(tool="match_document_stock", retrieved_at=datetime.now(UTC),
                    rows=products or (stock(),), status="ok")
    return compare("Are the PDF products in stock?", [[page(text)]] if isinstance(text, str) else text, result)


@pytest.mark.parametrize("text", [
    "SKU-100", "SKU SKU-100", "SKU: SKU-100", "sku: sKu-100", "(SKU-100),", "[SKU-100]!",
    "SKU-100, SKU SKU-100", "SKU-100\nSKU: SKU-100", "SKU | Product | Qty\nSKU-100 | Blue Pen | 72",
    "SKU-100 Blue Pen", "Blue Pen (SKU-100)", "Blue Pen", "BLUE PEN.",
])
def test_exactly_one_product_without_numeric_suffix_fallback(text):
    reply = answer(text, stock(), stock("100", "Different", 99))
    assert reply["products"] == [stock()]
    assert reply["status"] == "ok"
    assert reply["text"].count("7 units") == 1
    assert "no active" not in reply["text"]
    assert reply["sources"] == [page(text)]


@pytest.mark.parametrize("text", [
    "Blue Pen XL", "Blue Pen refill", "Dark Blue Pen", "Blue Pencil", "SKU OTHER-2 Blue Pen refill",
    "SKU OTHER-2 | Blue Pen", "SKU-100 Red Pen", "SKU-100 | Blue Pen XL", "SKU-1000",
    "SKU-100 OTHER-2 Blue Pen", "XSKU-100", "Blue Pen+",
])
def test_unresolved_variants_and_conflicts_never_borrow_another_balance(text):
    reply = answer(text, stock(), stock("RED-9", "Red Pen", 3))
    assert not reply["products"] and " units" not in reply["text"]
    assert reply["status"] in {"partial", "insufficient"}


def test_repeated_code_across_suppliers_keeps_both_pages_and_zero_is_distinct():
    other = stock("ABC-123", "Red Pen", 0)
    docs = [[page("SKU ABC-123, SKU-100", 3)], [page("SKU: sku-100", 5, "south")]]
    reply = answer(docs, stock(), other)
    assert reply["products"] == [other, stock()]
    assert "out of stock, 0 units" in reply["text"]
    assert "7 units [1, p3] [2, p5]" in reply["text"]
    assert [(s["document"], s["page"]) for s in reply["sources"]] == [("north", 3), ("south", 5)]


@pytest.mark.parametrize("delimiter", [" | ", "\t"])
def test_table_header_excludes_supplier_codes_and_quantities_and_keeps_row_identity(delimiter):
    from app.uploads import chunks

    text = "Supplier | Product | SKU | Qty\nCO-777 | Blue Pen | SKU-100 | 88\nCO-999 | Red Pen | RED | 20"
    [(number, text)] = chunks([text.replace(" | ", delimiter)])
    assert number == 1
    reply = answer(text, stock(), stock("RED", "Red Pen", 2))
    assert [item.sku for item in reply["products"]] == ["SKU-100", "RED"]
    assert reply["status"] == "ok"
    assert "CO-" not in reply["text"] and "88" not in reply["text"]


def test_duplicate_names_need_an_identifier_and_disagreements_are_conservative():
    rows = (stock(), stock("PEN-2", "Blue Pen", 11))
    assert "ambiguous" in answer("Blue Pen", *rows)["text"]
    assert answer("SKU-100 | Blue Pen", *rows)["products"] == [stock()]
    assert not answer("SKU-100\nSKU-100 | Red Pen", *rows)["products"]
    assert "OTHER-2" in answer("SKU OTHER-2 Blue Pen", *rows)["text"]


def test_boundaries_are_explicit_and_codes_have_priority_over_prose():
    rows = [stock(f"ABC-{n}") for n in range(11)]
    reply = answer(", ".join(row.sku for row in rows), *rows)
    assert reply["status"] == "partial" and len(reply["products"]) == 10
    assert "incomplete" in reply["text"]
    text = "\n".join([*(f"Clause {n}" for n in range(100)), "SKU-100"])
    refs = extract([[page(text)]])
    assert refs.truncated and len(refs.items) == MAX_ITEMS and refs.items[0].sku == "SKU-100"
    assert answer(text)["products"] == [stock()]


@pytest.mark.anyio
async def test_bounded_exact_queries_and_overflow_do_not_invent_absences(monkeypatch):
    from app.tools import inventory
    from app.security.access import DocumentStockClaims
    import time

    now = int(time.time())
    claims = DocumentStockClaims(iss="inventrix-web", aud="inventrix-ai", sub="1" * 24,
                                 org="2" * 24, membership="3" * 24, scope="inventory:read",
                                 role="staff", iat=now, exp=now+5, jti="fixture",
                                 call={"tool": "match_document_stock", "digest": "1" * 64})
    fetch = AsyncMock(return_value=[])
    monkeypatch.setattr(inventory, "_find", fetch)
    text = ", ".join(f"SKU-{n}" for n in range(35)) + "\nBlue Pen"
    refs = extract([[page(text)]])
    await inventory.document_stock(claims, AsyncMock(), refs)
    assert fetch.await_count == 4
    for call in fetch.await_args_list:
        _, query, fields, _, limit = call.args
        assert limit == 33 and str(query["organizationId"]) == claims.org and query["status"] == "active"
        assert set(fields) == {"_id", "sku", "name", "currentStock", "minimumStock"}
        assert 1 <= len(query.get("sku", query.get("name"))["$in"]) <= 16
    fetch.return_value = [stock().model_dump()] * 33
    result = await inventory.document_stock(claims, AsyncMock(), refs)
    assert result.status == "partial" and not result.rows
    fetch.return_value = [dict(stock().model_dump(), currentStock=-1)]
    result = await inventory.document_stock(claims, AsyncMock(), refs)
    assert result.status == "partial" and not result.rows

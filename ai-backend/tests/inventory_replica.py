"""Run only through tests/ai/inventory.test.mjs with a disposable replica."""

import asyncio
import json
import re

from pymongo import AsyncMongoClient, monitoring

from app.security.access import AccessVerifier
from app.document_answers import compare
from app.document_items import extract
from app.tools.inventory import document_stock, execute_inventory


class Reads(monitoring.CommandListener):
    def __init__(self):
        self.operations = []

    def started(self, event):
        self.operations.append(event.command_name)

    def succeeded(self, event):
        pass

    def failed(self, event):
        pass


async def main():
    setup = json.loads(input())
    assert re.fullmatch(r"inventrix_[a-f0-9]{32}", setup["replica"])
    verifier = AccessVerifier(setup["publicKey"])
    listener = Reads()
    async with AsyncMongoClient(
        "127.0.0.1", setup["port"], directConnection=True, replicaSet=setup["replica"],
        serverSelectionTimeoutMS=1500, maxPoolSize=3, event_listeners=[listener],
    ) as client:
        async def read(tool, **args):
            print(json.dumps({"tool": tool, **args}), flush=True)
            token = json.loads(input())
            return await execute_inventory(token, verifier, client.inventrix_fixture)

        stock = await read("get_product_stock", sku="a")
        assert stock.rows[0].model_dump() == {
            "sku": "A", "name": "Alpha", "currentStock": 8, "minimumStock": 8,
        }
        for sku in ("D", "F", "LEGACY", "ARCHIVED"):
            assert (await read("get_product_stock", sku=sku)).status == "not_found"
        low = await read("get_low_stock_products")
        assert [row.sku for row in low.rows] == ["A", "B"]
        page = await read("get_low_stock_products", limit=1)
        assert page.status == "partial" and len(page.rows) == 1
        details = await read("get_product_details", sku="A")
        assert details.rows[0].brand == "Example"
        assert set(details.rows[0].model_dump()) == {
            "sku", "name", "currentStock", "minimumStock", "brand", "maximumStock",
        }
        summary = await read("get_inventory_summary")
        assert summary.rows[0].model_dump() == {
            "activeProducts": 3, "lowStockProducts": 2, "outOfStockProducts": 1, "totalUnits": 19,
        }
        history = await read("get_inventory_movements", sku="A", days=7)
        assert len(history.rows) == 1 and history.rows[0].quantity == 3
        assert history.window_start <= history.rows[0].timestamp < history.window_end
        assert set(history.rows[0].model_dump()) == {
            "type", "quantity", "previousStock", "newStock", "timestamp",
        }
        assert listener.operations == ["find"] * 11

        refs = extract([[{"document": "1" * 32, "page": 2,
                          "quote": "SKU-100, ONLY-7, OLD-1, MIX-1\nBlack Pen\nForeign Only"}]])
        print(json.dumps({"tool": "match_document_stock"}), flush=True)
        grant = verifier.verify_document_stock(json.loads(input()))
        result = await document_stock(grant, client.inventrix_fixture, refs)
        assert result.status == "ok"
        assert [(row.sku, row.currentStock) for row in result.rows] == [("SKU-100", 7), ("EMPTY-2", 0)]
        answer = compare("Are PDF items in stock?", refs, result)
        assert answer["status"] == "partial" and len(answer["products"]) == 2
        assert "7 units" in answer["text"] and "out of stock, 0 units" in answer["text"]
        assert listener.operations[11:] == ["find", "find"]


if __name__ == "__main__":
    asyncio.run(main())

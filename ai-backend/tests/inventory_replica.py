"""Run only through tests/ai/inventory.test.mjs with a disposable replica."""

import asyncio
import json
import re

from pymongo import AsyncMongoClient, monitoring

from app.security.access import AccessVerifier
from app.tools.inventory import execute_inventory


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


if __name__ == "__main__":
    asyncio.run(main())

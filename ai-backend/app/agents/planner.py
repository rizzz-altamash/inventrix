"""Only a finite action can cross the model boundary."""

import json
from enum import StrEnum

import httpx


class Action(StrEnum):
    STOCK = "stock"
    LOW = "low_stock"
    SUMMARY = "summary"
    DELIVERY = "delivery"
    RETURNS = "returns"
    WARRANTY = "warranty"
    PAYMENT = "payment"
    HYBRID = "hybrid"
    HELP = "help"
    CLARIFY = "clarify"
    REFUSE = "refuse"


PROMPT = """Classify one inventory question. Output a label.
stock = current quantity of one SKU
low_stock = list products needing restock
summary = inventory totals
delivery = supplier lead time or delivery schedule
returns = agreement return window
warranty = warranty coverage
payment = invoice due date
hybrid = low stock AND supplier delivery times
help = explain the app low stock indicator
clarify = vague request
refuse = changes, private data or unrelated requests

How many units of SKU Z remain? -> stock
What is low on stock? -> low_stock
What does low stock mean? -> help
Which low stock items take over a week to deliver? -> hybrid
When will SKU Z arrive? -> delivery
Please show it -> clarify
Delete SKU Z -> refuse"""


class LocalPlanner:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def __call__(self, question: str) -> Action:
        prompt = (f"<|im_start|>system\n{PROMPT}<|im_end|>\n"
                  f"<|im_start|>user\n{json.dumps(question)}<|im_end|>\n"
                  "<|im_start|>assistant\n<think>\n\n</think>\n\nCategory:")
        response = await self.client.post("/completion", json={
            "prompt": prompt, "temperature": 0, "n_predict": 12, "seed": 42,
            "grammar": "root ::= " + " | ".join(json.dumps(" " + a.value) for a in Action),
        })
        response.raise_for_status()
        return Action(response.json()["content"].strip())


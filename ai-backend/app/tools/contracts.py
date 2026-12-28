from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)


Sku = Annotated[str, StringConstraints(pattern=r"^[A-Z0-9-]{1,64}$")]
Limit = Annotated[int, Field(ge=1, le=50)]
Quantity = Annotated[int, Field(ge=0, le=2**53 - 1)]


class StockCall(StrictModel):
    tool: Literal["get_product_stock"]
    sku: Sku


class LowStockCall(StrictModel):
    tool: Literal["get_low_stock_products"]
    limit: Limit = 20


class DetailsCall(StrictModel):
    tool: Literal["get_product_details"]
    sku: Sku


class SummaryCall(StrictModel):
    tool: Literal["get_inventory_summary"]


class MovementsCall(StrictModel):
    tool: Literal["get_inventory_movements"]
    sku: Sku
    days: Annotated[int, Field(ge=1, le=31)]
    limit: Limit = 20


ToolCall = Annotated[
    StockCall | LowStockCall | DetailsCall | SummaryCall | MovementsCall,
    Field(discriminator="tool"),
]


class Counts(StrictModel):
    currentStock: Quantity
    minimumStock: Quantity


class Stock(Counts):
    sku: Sku
    name: Annotated[str, Field(min_length=1, max_length=100)]


class Details(Stock):
    brand: Annotated[str, Field(max_length=200)] | None = None
    maximumStock: Quantity

    @model_validator(mode="after")
    def thresholds(self):
        if self.minimumStock >= self.maximumStock:
            raise ValueError("Invalid stock thresholds")
        return self


class Movement(StrictModel):
    type: Literal["in", "out", "adjustment", "transfer"]
    quantity: Quantity
    previousStock: Quantity
    newStock: Quantity
    timestamp: datetime

    @model_validator(mode="after")
    def balance(self):
        delta = self.newStock - self.previousStock
        if self.type == "adjustment":
            valid = self.newStock == self.quantity
        else:
            amount = {"in": delta, "out": -delta, "transfer": abs(delta)}[self.type]
            valid = self.quantity > 0 and amount == self.quantity
        if not valid:
            raise ValueError("Inconsistent movement")
        return self


class Summary(StrictModel):
    activeProducts: int
    lowStockProducts: int
    outOfStockProducts: int
    totalUnits: Quantity


class Result(StrictModel):
    tool: str
    retrieved_at: datetime
    status: Literal["ok", "partial", "not_found"]
    rows: tuple[Details | Stock | Movement | Summary, ...]
    window_start: datetime | None = None
    window_end: datetime | None = None

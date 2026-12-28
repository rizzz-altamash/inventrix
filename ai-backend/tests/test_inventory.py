import time
from unittest.mock import AsyncMock
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from fastapi import HTTPException
from pymongo.errors import ExecutionTimeout

from app.security.access import AccessVerifier
from app.tools import inventory
from app.tools.contracts import Details, Movement
from datetime import UTC, datetime
from pydantic import ValidationError

pytestmark = pytest.mark.anyio
STOCK = {"tool": "get_product_stock", "sku": "ABC"}
SUMMARY = {"tool": "get_inventory_summary"}


@pytest.fixture(scope="module")
def key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def verifier(key):
    return AccessVerifier(key.public_key().public_bytes(
        Encoding.PEM, PublicFormat.SubjectPublicKeyInfo
    ).decode())


def issue(key, call, role="admin", typ="inventrix-tool+jwt", lifetime=5):
    now = int(time.time())
    return jwt.encode({
        "iss": "inventrix-web", "aud": "inventrix-ai", "sub": "1" * 24,
        "org": "2" * 24, "membership": "3" * 24, "scope": "inventory:read",
        "role": role, "call": call, "iat": now, "exp": now + lifetime, "jti": str(uuid4()),
    }, key, algorithm="RS256", headers={"typ": typ})


@pytest.mark.parametrize("call", [
    {**STOCK, "sku": {"$gt": ""}}, {**STOCK, "sku": "a.*"}, {**STOCK, "org": "4" * 24},
    {"tool": "delete_product"}, {"tool": "get_low_stock_products", "limit": 51},
    {"tool": "get_low_stock_products", "limit": True},
    {"tool": "get_inventory_movements", "sku": "ABC", "days": 32},
])
async def test_invalid_call_never_touches_database(key, verifier, call):
    with pytest.raises(HTTPException) as error:
        await inventory.execute_inventory(issue(key, call), verifier, None)
    assert error.value.status_code == 401


@pytest.mark.parametrize("call", [
    SUMMARY, {"tool": "get_product_details", "sku": "ABC"},
    {"tool": "get_inventory_movements", "sku": "ABC", "days": 7},
])
async def test_staff_denied_before_read(key, verifier, call):
    with pytest.raises(HTTPException) as error:
        await inventory.execute_inventory(issue(key, call, "staff"), verifier, None)
    assert error.value.status_code == 403


async def test_grant_separation_and_replay(key, verifier, monkeypatch):
    read = AsyncMock(return_value=[])
    monkeypatch.setattr(inventory, "_find", read)
    token = issue(key, STOCK, "staff")
    with pytest.raises(HTTPException):
        verifier.verify(token)
    db = AsyncMock()
    result = await inventory.execute_inventory(token, verifier, db)
    assert result.status == "not_found"
    for bad in (token, issue(key, STOCK, lifetime=10), issue(key, STOCK, typ="inventrix-access+jwt")):
        with pytest.raises(HTTPException) as error:
            await inventory.execute_inventory(bad, verifier, db)
        assert error.value.status_code == 401
    read.assert_awaited_once()


async def test_staff_low_stock_projection(key, verifier, monkeypatch):
    rows = [{"sku": "A", "name": "Alpha", "currentStock": 0, "minimumStock": 0}]
    fetch = AsyncMock(return_value=rows)
    monkeypatch.setattr(inventory, "_find", fetch)
    grant = issue(key, {"tool": "get_low_stock_products"}, "staff")
    result = await inventory.execute_inventory(grant, verifier, AsyncMock())
    assert result.rows[0].currentStock == 0
    assert fetch.await_args.args[2] == {
        "_id": 0, "sku": 1, "name": 1, "currentStock": 1, "minimumStock": 1,
    }
    assert fetch.await_args.args[-1] == 21


async def test_partial_low_stock_keeps_valid_rows(key, verifier, monkeypatch):
    valid = {"name": "Alpha", "sku": "X" * 64, "currentStock": 1, "minimumStock": 3}
    rows = [dict(valid, sku="X" * 65), dict(valid, currentStock=0.5), valid]
    monkeypatch.setattr(inventory, "_find", AsyncMock(return_value=rows))
    result = await inventory.execute_inventory(issue(key, {"tool": "get_low_stock_products"}), verifier, AsyncMock())
    assert result.status == "partial"
    assert [r.sku for r in result.rows] == [valid["sku"]]


async def test_thresholds_and_absolute_zero():
    details = dict(name="Item", sku="ITEM-1", currentStock=0, minimumStock=2)
    with pytest.raises(ValidationError):
        Details(**details, maximumStock=2)
    assert Details(**details, maximumStock=3).currentStock == 0
    row = dict(previousStock=10, newStock=0, quantity=0, timestamp=datetime.now(UTC))
    assert Movement(**row, type="adjustment").newStock == 0
    for kind in ("transfer", "out", "in"):
        with pytest.raises(ValidationError):
            Movement(**row, type=kind)


async def test_duplicate_sku_fails_closed(key, verifier, monkeypatch):
    fetch = AsyncMock(return_value=[{"sku": "ABC"}, {"sku": "ABC"}])
    monkeypatch.setattr(inventory, "_find", fetch)
    with pytest.raises(HTTPException) as error:
        await inventory.execute_inventory(issue(key, STOCK), verifier, AsyncMock())
    assert error.value.status_code == 503


@pytest.mark.parametrize("failure", [TimeoutError(), ExecutionTimeout("private-fixture")])
async def test_timeout_returns_safe_error(key, verifier, monkeypatch, failure):
    monkeypatch.setattr(inventory, "_find", AsyncMock(side_effect=failure))
    with pytest.raises(HTTPException) as error:
        await inventory.execute_inventory(issue(key, STOCK), verifier, AsyncMock())
    assert error.value.status_code == 503
    assert "private-fixture" not in error.value.detail


async def test_summary_boundaries(key, verifier, monkeypatch):
    fetch = AsyncMock()
    monkeypatch.setattr(inventory, "_find", fetch)
    for size in (0, 1000, 1001):
        fetch.return_value = [{"currentStock": 1.0, "minimumStock": 1}] * size
        result = await inventory.execute_inventory(issue(key, SUMMARY), verifier, AsyncMock())
        if size == 1001:
            assert result.status == "partial" and not result.rows
        else:
            assert result.rows[0].totalUnits == result.rows[0].lowStockProducts == size


async def test_dashboard_threshold_and_zero_subset(key, verifier, monkeypatch):
    rows = [{"currentStock": n, "minimumStock": 7} for n in (0, 7, 8)]
    monkeypatch.setattr(inventory, "_find", AsyncMock(return_value=rows))
    result = await inventory.execute_inventory(issue(key, SUMMARY), verifier, AsyncMock())
    row, = result.rows
    assert (row.activeProducts, row.totalUnits, row.lowStockProducts, row.outOfStockProducts) == (3, 15, 2, 1)


@pytest.mark.parametrize("bad", [-1, 0.5, True, "1", None])
async def test_malformed_stock_never_becomes_zero(key, verifier, monkeypatch, bad):
    rows = [{"currentStock": bad, "minimumStock": 1}]
    monkeypatch.setattr(inventory, "_find", AsyncMock(return_value=rows))
    with pytest.raises(HTTPException) as error:
        await inventory.execute_inventory(issue(key, SUMMARY), verifier, AsyncMock())
    assert error.value.status_code == 503

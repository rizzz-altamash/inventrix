import pytest


@pytest.mark.anyio
@pytest.mark.parametrize("method,path,status,code", [
    ("GET", "/private-fixture-value", 404, "NOT_FOUND"),
    ("POST", "/health", 405, "METHOD_NOT_ALLOWED"),
    ("GET", "/example/private-fixture-value", 422, "VALIDATION_ERROR"),
    ("GET", "/failure", 500, "INTERNAL_ERROR"),
])
async def test_errors(client, method, path, status, code):
    response = await client.request(method, path)
    assert response.status_code == status
    assert response.headers["cache-control"] == "no-store"
    error = response.json()["error"]
    assert error["code"] == code
    assert error["request_id"] == response.headers["x-request-id"]
    assert "private-fixture-value" not in response.text
    if status == 405:
        assert "GET" in response.headers["allow"]

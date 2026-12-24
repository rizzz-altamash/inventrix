import json
import logging

import pytest


@pytest.mark.anyio
async def test_log_redaction(client, caplog, monkeypatch):
    logger = logging.getLogger("inventrix.ai.requests")
    monkeypatch.setattr(logger, "handlers", [caplog.handler])
    secret = "private-fixture-value"
    for path in ("/health", f"/example/{secret}", f"/{secret}", "/failure"):
        response = await client.request(
            "GET", path, params={"token": secret}, content=secret,
            headers={"Authorization": secret, "Cookie": f"session={secret}"},
        )
        event = json.loads(caplog.records[-1].getMessage())
        assert event["request_id"] == response.headers["x-request-id"]
        assert event["status_code"] == response.status_code
        assert event["duration_ms"] >= 0
    assert len(caplog.records) == 4
    assert secret not in caplog.text
    assert logging.getLogger("uvicorn.access").disabled

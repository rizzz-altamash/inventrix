import time
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.factory import create_app

pytestmark = pytest.mark.anyio


@pytest.fixture(scope="module")
def key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
async def api(key):
    public = key.public_key().public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo)
    app = create_app(Settings(environment="test", public_key=public.decode()))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as session:
        yield session


def bearer(key, *, typ="inventrix-access+jwt", omit=None, **changes):
    now = int(time.time())
    claims = {
        "iss": "inventrix-web", "aud": "inventrix-ai", "sub": "1" * 24,
        "org": "2" * 24, "membership": "3" * 24, "scope": "access:check",
        "action": "POST /v1/access", "iat": now, "exp": now + 30, "jti": str(uuid4()),
        **changes,
    }
    claims.pop(omit, None)
    token = jwt.encode(claims, key, algorithm="RS256", headers={"typ": typ})
    return {"Authorization": "Bearer " + token}


async def test_unconfigured_service():
    app = create_app(Settings(public_key=""))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as session:
        assert (await session.post("/v1/access")).status_code == 503
        assert (await session.get("/health")).status_code == 200


async def test_single_use(api, key):
    headers = bearer(key)
    response = await api.post("/v1/access", headers=headers)
    assert response.status_code == 204
    assert not response.content
    assert response.headers["cache-control"] == "no-store"
    assert (await api.post("/v1/access", headers=headers)).status_code == 401


@pytest.mark.parametrize("changes", [
    {"aud": "other"}, {"iss": "other"}, {"exp": 1}, {"iat": 1},
    {"scope": "admin"}, {"action": "POST /v1/chat"}, {"org": "invalid"},
    {"omit": "membership"}, {"typ": "JWT"}, {"jti": "bad"}, {"extra": True},
])
async def test_invalid_claims(api, key, changes):
    response = await api.post("/v1/access", headers=bearer(key, **changes))
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


async def test_timing_and_signature(api, key):
    now = int(time.time())
    token = bearer(key)["Authorization"]
    prefix, signature = token.rsplit(".", 1)
    altered = prefix + "." + ("A" if signature[0] != "A" else "B") + signature[1:]
    for headers in [
        {}, {"Authorization": altered}, {"Authorization": "Bearer invalid"},
        bearer(key, iat=now + 60, exp=now + 90), bearer(key, iat=now - 31, exp=now - 1),
        bearer(key, exp=now + 120), [("Authorization", token), ("Authorization", token)],
    ]:
        response = await api.post("/v1/access", headers=headers)
        assert response.status_code == 401
        assert signature not in response.text


async def test_no_request_parameters(api, key):
    headers = bearer(key)
    assert (await api.post("/v1/access?role=admin", headers=headers)).status_code == 400
    response = await api.post("/v1/access", headers=headers, json={"role": "admin"})
    assert response.status_code == 400

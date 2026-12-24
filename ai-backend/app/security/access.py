import time
from threading import Lock
from typing import Annotated, Literal
from uuid import UUID

import jwt
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
from cryptography.hazmat.primitives.serialization import load_pem_public_key
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints

ObjectId = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{24}$")]


class AccessClaims(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)
    iss: Literal["inventrix-web"]
    aud: Literal["inventrix-ai"]
    sub: ObjectId
    org: ObjectId
    membership: ObjectId
    scope: Literal["access:check"]
    action: Literal["POST /v1/access"]
    iat: int
    exp: int
    jti: str


class AccessVerifier:
    """One local worker only. Never evict unexpired IDs to admit new ones."""

    def __init__(self, pem: str):
        key = load_pem_public_key(pem.replace("\\n", "\n").encode())
        if not isinstance(key, RSAPublicKey) or key.key_size < 2048:
            raise ValueError("Invalid service key")
        self.key = key
        self.used: dict[str, int] = {}
        self.lock = Lock()

    def verify(self, token: str) -> AccessClaims:
        try:
            if not 0 < len(token) <= 4096:
                raise ValueError
            decoded = jwt.decode_complete(
                token, self.key, algorithms=["RS256"],
                issuer="inventrix-web", audience="inventrix-ai",
                options={"require": list(AccessClaims.model_fields), "strict_aud": True},
            )
            if decoded["header"] != {"alg": "RS256", "typ": "inventrix-access+jwt"}:
                raise ValueError
            claims = AccessClaims.model_validate(decoded["payload"])
            identifier = UUID(claims.jti)
            if identifier.version != 4 or str(identifier) != claims.jti:
                raise ValueError
            if not 0 < claims.exp - claims.iat <= 30:
                raise ValueError
        except (jwt.InvalidTokenError, ValueError, TypeError, OverflowError):
            raise HTTPException(401) from None

        with self.lock:
            now = int(time.time())
            if not claims.iat <= now < claims.exp or claims.jti in self.used:
                raise HTTPException(401)
            if len(self.used) >= 4096:
                self.used = {key: exp for key, exp in self.used.items() if exp > now}
                if len(self.used) >= 4096:
                    raise HTTPException(503)
            self.used[claims.jti] = claims.exp
        return claims

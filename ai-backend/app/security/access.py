import time
from threading import Lock
from typing import Annotated, Literal
from uuid import UUID

import jwt
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
from cryptography.hazmat.primitives.serialization import load_pem_public_key
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints

from ..tools.contracts import ToolCall

ObjectId = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{24}$")]


class ServiceClaims(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)
    iss: Literal["inventrix-web"]
    aud: Literal["inventrix-ai"]
    sub: ObjectId
    org: ObjectId
    membership: ObjectId
    iat: int
    exp: int
    jti: str


class AccessClaims(ServiceClaims):
    scope: Literal["access:check"]
    action: Literal["POST /v1/access"]


class GeminiClaims(ServiceClaims):
    scope: Literal["gemini:chat"]
    role: Literal["admin", "staff"]
    action: Literal["POST /v1/chat"]
    digest: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


class WorkspaceClaims(ServiceClaims):
    publicDemo: bool = False
    scope: Literal["workspace:chat"]
    role: Literal["admin", "staff"]
    action: Literal["POST /v1/plan", "POST /v1/assistant", "POST /v1/recruiter",
                    "POST /v1/upload", "POST /v1/documents"]
    digest: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


class DocumentStockCall(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)
    tool: Literal["match_document_stock"]
    digest: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


class DocumentStockClaims(ServiceClaims):
    scope: Literal["inventory:read"]
    role: Literal["admin", "staff"]
    call: DocumentStockCall


class ToolClaims(ServiceClaims):
    scope: Literal["inventory:read"]
    role: Literal["admin", "staff"]
    call: ToolCall


class AccessVerifier:
    """Local replay cache. Production also checks shared state. Never evict unexpired IDs to admit new ones."""

    def __init__(self, pem: str):
        key = load_pem_public_key(pem.replace("\\n", "\n").encode())
        if not isinstance(key, RSAPublicKey) or key.key_size < 2048:
            raise ValueError("Invalid service key")
        self.key = key
        self.used: dict[str, int] = {}
        self.lock = Lock()

    def verify(self, token: str) -> AccessClaims:
        return self._verify(token, AccessClaims, "inventrix-access+jwt", 30)

    def verify_document_stock(self, token: str) -> DocumentStockClaims:
        return self._verify(token, DocumentStockClaims, "inventrix-tool+jwt", 5)

    def verify_tool(self, token: str) -> ToolClaims:
        return self._verify(token, ToolClaims, "inventrix-tool+jwt", 5)

    def verify_workspace(self, token: str) -> WorkspaceClaims:
        return self._verify(token, WorkspaceClaims, "inventrix-workspace+jwt", 30)

    def verify_gemini(self, token: str) -> GeminiClaims:
        return self._verify(token, GeminiClaims, "inventrix-gemini+jwt", 30)

    def _verify[T: ServiceClaims](self, token: str, schema: type[T], typ: str, ttl: int) -> T:
        try:
            if not 0 < len(token) <= 4096:
                raise ValueError
            decoded = jwt.decode_complete(
                token, self.key, algorithms=["RS256"],
                issuer="inventrix-web", audience="inventrix-ai",
                options={"require": [name for name, field in schema.model_fields.items() if field.is_required()],
                         "strict_aud": True},
            )
            if decoded["header"] != {"alg": "RS256", "typ": typ}:
                raise ValueError
            claims = schema.model_validate(decoded["payload"])
            identifier = UUID(claims.jti)
            if identifier.version != 4 or str(identifier) != claims.jti:
                raise ValueError
            if not 0 < claims.exp - claims.iat <= ttl:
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

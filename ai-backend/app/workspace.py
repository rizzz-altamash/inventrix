"""Signed two-step workspace chat. No evaluation fixtures or browser identities."""

import asyncio
import time
from contextlib import AsyncExitStack, asynccontextmanager
from datetime import UTC, datetime
from hashlib import sha256
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict
from pymongo import AsyncMongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError, PyMongoError

from . import agreements
from .agents.evidence import TOPICS, extract
from .agents.grounded import ask_grounded
from .agents.guards import normalize, verify_inventory
from .agents.planner import Action
from .agents.workflow import Agent, decide, inventory_call
from .providers.contracts import GeminiSettings, ProviderFailure, RateLimited
from .providers.gemini import planner
from .providers.generation import GeminiGenerator
from .retrieval.cloud import cloud_client
from .retrieval.gemini import gemini_encoder
from .retrieval.search import RetrievalError
from .tools.contracts import Sku, Stock, StrictModel
from .tools.inventory import execute_inventory


class WorkspaceSettings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", hide_input_in_errors=True)
    inventrix_ai_log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    inventrix_ai_docs_enabled: bool = True
    inventrix_ai_enabled: bool = False
    inventrix_ai_environment: Literal["development", "test", "production"] = "development"
    inventrix_ai_public_key: str = ""
    inventrix_ai_data_approved: bool = False
    inventrix_ai_documents_enabled: bool = False
    inventrix_ai_state_uri: SecretStr | None = None
    mongodb_readonly_uri: SecretStr | None = None
    mongodb_ingest_uri: SecretStr | None = None
    inventrix_ai_private_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_rpm: int = 5
    gemini_daily_limit: int = 50
    qdrant_url: str = ""
    qdrant_read_api_key: SecretStr | None = None
    qdrant_ingest_api_key: SecretStr | None = None

    def check(self):
        if not (self.inventrix_ai_public_key and self.inventrix_ai_data_approved and
                self.mongodb_readonly_uri and self.gemini_api_key):
            raise RuntimeError("Workspace chat needs a public key, data approval and read credentials.")
        if self.inventrix_ai_environment == "production" and not self.inventrix_ai_state_uri:
            raise RuntimeError("Shared security state required.")
        if self.inventrix_ai_private_key:
            raise RuntimeError("The signing key belongs only on the web server.")
        if self.mongodb_ingest_uri or self.qdrant_ingest_api_key:
            raise RuntimeError("Remove ingestion credentials from the runtime.")
        if self.inventrix_ai_documents_enabled and not (self.qdrant_url and self.qdrant_read_api_key):
            raise RuntimeError("Agreement retrieval requires Qdrant read credentials.")


class Question(StrictModel):
    question: str = Field(min_length=1, max_length=500)


class Execution(Question):
    action: Action
    grant: str | None = Field(max_length=4096)


class Source(StrictModel):
    sku: Sku
    chunk: str = Field(pattern="^[a-f0-9]{64}$")


async def consume(store, claims, *, stage=None):
    if store is None:
        return
    now = int(time.time())
    try:
        await store.insert_one({"_id": claims.jti, "expires": datetime.fromtimestamp(claims.exp, UTC)})
        if stage:
            counter = await store.find_one_and_update(
                {"_id": f"limit/{stage}/{claims.sub}/{now // 60}"},
                {"$inc": {"count": 1}, "$setOnInsert": {"expires": datetime.fromtimestamp(now + 120, UTC)}},
                upsert=True, return_document=ReturnDocument.AFTER)
            if counter["count"] > 30:
                raise HTTPException(429)
    except DuplicateKeyError:
        raise HTTPException(401) from None
    except PyMongoError:
        raise HTTPException(503) from None
    if time.time() >= claims.exp:
        raise HTTPException(401)


async def authenticate(request):
    state = request.app.state
    headers = request.headers.getlist("authorization")
    if len(headers) != 1 or not headers[0].startswith("Bearer "):
        raise HTTPException(401)
    claims = state.access_verifier.verify_workspace(headers[0][7:])
    if claims.action != "POST " + request.url.path:
        raise HTTPException(401)
    if request.url.query or request.headers.get("content-type") != "application/json":
        raise HTTPException(400)
    body = bytearray()
    async for part in request.stream():
        if len(body) + len(part) > 8192:
            raise HTTPException(400)
        body.extend(part)
    if sha256(body).hexdigest() != claims.digest or time.time() >= claims.exp:
        raise HTTPException(401)
    await consume(state.security, claims, stage=request.url.path)
    return claims, body


def render(reply, bundle):
    answer = reply.answer
    if answer.status == "rate_limited":
        raise HTTPException(429)
    if answer.status in ("timeout", "unavailable"):
        raise HTTPException(503)
    inventory = answer.inventory
    products = [r for r in inventory.rows if type(r) is Stock] if inventory else []
    text = reply.text
    if answer.status == "insufficient":
        text = "No verified agreement evidence is available for this request."
    elif inventory and not inventory.rows and inventory.status == "ok":
        text = "No low-stock products found."
    suppliers = {s.supplier_id: s.name for s in bundle.catalog.suppliers}
    return dict(text=text, status=answer.status, products=products,
                retrieved=inventory.retrieved_at.isoformat().replace("+00:00", "Z") if inventory else None,
                sources=[dict(sku=c.sku, chunk=c.chunk_id, supplier=suppliers[c.supplier_id],
                              page=c.page, version=c.version, comparison=c.comparison)
                         for c in answer.citations])


async def execute(state, claims, item):
    source = isinstance(item, Source)
    stock = None
    if source:
        if claims.role != "admin":
            raise HTTPException(403)
        documents = True
    else:
        if item.action == Action.REFUSE and item.grant is None:
            return dict(status="denied", text="Unable to answer safely.", products=[], sources=[], retrieved=None)
        question = normalize(item.question)
        action, sku = decide(item.action, question, claims.role)
        if item.action != action:
            raise HTTPException(400)
        call = inventory_call(action, sku)
        if bool(call) != bool(item.grant):
            raise HTTPException(403)
        if call:
            async def authorize(grant):
                if (grant.sub, grant.membership) != (claims.sub, claims.membership):
                    raise HTTPException(403)
                await consume(state.security, grant)

            stock = await execute_inventory(item.grant, state.access_verifier, state.inventory,
                                            expected=(claims.org, claims.role, call),
                                            chat_only=True, authorize=authorize)
            verify_inventory(stock)
        documents = action in TOPICS or action == Action.HYBRID
    bundle = await agreements.load(state, claims) if documents else agreements.empty(claims.org, claims.role)
    day = datetime.now(UTC).date()
    try:
        if source:
            chunk = bundle.registry.eligible(bundle.scope, sku=item.sku, as_of=day).get(item.chunk)
            if not chunk or not any(extract(chunk, item.sku, topic, False) for topic in TOPICS):
                raise HTTPException(404)
            output = {"quote": chunk.text}
        else:
            async def planned(prompt):
                if prompt != question:
                    raise PermissionError
                return action

            async def read(scope, requested):
                if scope != bundle.scope or requested != call or stock is None:
                    raise PermissionError
                return stock

            agent = Agent(lambda: bundle.scope, planned, read, bundle.catalog, bundle.registry,
                          bundle.index, day, retrieval_threshold=0.70)
            output = render(await ask_grounded(agent, state.generator, question), bundle)
        await agreements.current(state.inventory, bundle)
        if day != datetime.now(UTC).date():
            raise HTTPException(409)
        return output
    finally:
        await asyncio.to_thread(bundle.close)


async def dispatch(request: Request):
    state = request.app.state
    try:
        async with asyncio.timeout(32):
            claims, body = await authenticate(request)
            if request.url.path == "/v1/plan":
                item = Question.model_validate_json(body)
                try:
                    question = normalize(item.question)
                    action, sku = decide(await state.planner(question), question, claims.role)
                except PermissionError:
                    action, sku = Action.REFUSE, ""
                return {"action": action, "call": inventory_call(action, sku)}
            try:
                item = Execution.model_validate_json(body)
            except ValidationError:
                item = Source.model_validate_json(body)
            return await execute(state, claims, item)
    except HTTPException:
        raise
    except ValidationError:
        raise HTTPException(400) from None
    except PermissionError:
        raise HTTPException(403) from None
    except RateLimited:
        raise HTTPException(429) from None
    except (TimeoutError, ProviderFailure, PyMongoError, RetrievalError, ValueError):
        raise HTTPException(503) from None


def attach(app, config):
    config.check()

    @asynccontextmanager
    async def runtime(service):
        state = service.state
        async with AsyncExitStack() as stack:
            async def database(uri):
                client = AsyncMongoClient(uri.get_secret_value(), serverSelectionTimeoutMS=3000,
                                          timeoutMS=4000, maxPoolSize=5)
                stack.push_async_callback(client.close)
                db = client.get_default_database()
                await db.command("ping")
                return db

            try:
                state.inventory = await database(config.mongodb_readonly_uri)
                state.security = None
                if config.inventrix_ai_state_uri:
                    db = await database(config.inventrix_ai_state_uri)
                    if db.name == state.inventory.name:
                        raise RuntimeError("Separate security database required")
                    state.security = db.ai_security
                    await state.security.create_index("expires", expireAfterSeconds=0)
                state.documents = config.inventrix_ai_documents_enabled
                if state.documents:
                    state.cloud = stack.enter_context(cloud_client(
                        config.qdrant_url, config.qdrant_read_api_key.get_secret_value()))
                    state.encoder = stack.enter_context(gemini_encoder(config.gemini_api_key.get_secret_value()))
                settings = GeminiSettings(api_key=config.gemini_api_key, rpm=config.gemini_rpm,
                                          daily_limit=config.gemini_daily_limit)
                state.planner = await stack.enter_async_context(planner(settings))
                state.generator = GeminiGenerator(state.planner)
            except Exception:
                raise RuntimeError("Workspace initialization failed. Check credentials and service access.") from None
            yield

    router = APIRouter(lifespan=runtime)
    for path in ("/v1/plan", "/v1/assistant"):
        router.add_api_route(path, dispatch, methods=["POST"])
    app.include_router(router)

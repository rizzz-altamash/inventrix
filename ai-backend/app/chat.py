"""Explicit single-worker development applications for the authenticated chat gateway."""

import asyncio
import os
from contextlib import asynccontextmanager
from dataclasses import replace

from fastapi import APIRouter, FastAPI, HTTPException, Request
from pymongo import AsyncMongoClient

from .agents.guards import verify_inventory
from .core.config import Settings, load_settings
from .main import create_app
from .tools.contracts import Stock, Summary
from .tools.inventory import execute_inventory


def required(name):
    value = os.getenv(name, "")
    if not value or not value.isascii() or not value.isprintable() or " " in value:
        raise RuntimeError(f"Missing or invalid {name}")
    return value


@asynccontextmanager
async def gemini_runtime(app: FastAPI):
    from evaluation.chat_service import read_sample
    from evaluation.corpus import ADMIN, AS_OF, CATALOG, load_registry
    from .agents.workflow import Agent
    from .providers.gemini import planner
    from .providers.generation import GeminiGenerator
    from .retrieval.cloud import COLLECTION, CloudIndex, cloud_client
    from .retrieval.gemini import MODEL, gemini_encoder

    if (os.getenv("QDRANT_INGEST_API_KEY") or os.getenv("MONGODB_READONLY_URI")
            or os.getenv("QDRANT_COLLECTION", COLLECTION) != COLLECTION
            or os.getenv("GEMINI_EMBEDDING_MODEL", MODEL) != MODEL):
        raise RuntimeError("Use only the approved sample collection and read credentials")
    registry = load_registry()
    with cloud_client(required("QDRANT_URL"), required("QDRANT_READ_API_KEY")) as client, \
            gemini_encoder(required("GEMINI_API_KEY")) as encoder:
        index = CloudIndex(client, registry, ADMIN, encoder)
        try:
            async with planner() as model:
                staff = ADMIN.model_copy(update={"role": "staff", "document_ids": frozenset()})
                admin = Agent(lambda: ADMIN, model, read_sample, CATALOG, registry, index, AS_OF,
                              retrieval_threshold=0.70)
                app.state.agents = {"admin": admin, "staff": replace(admin, scope=lambda: staff)}
                app.state.generator = GeminiGenerator(model)
                yield
        finally:
            index.close()


@asynccontextmanager
async def inventory_runtime(app: FastAPI):
    uri = required("MONGODB_READONLY_URI")
    client = AsyncMongoClient(uri, serverSelectionTimeoutMS=3000, timeoutMS=3000, maxPoolSize=5)
    try:
        app.state.inventory = client.get_default_database()
        await app.state.inventory.command("ping")
        yield
    finally:
        await client.close()


async def inventory_chat(request: Request):
    headers = request.headers.getlist("authorization")
    if len(headers) != 1 or not headers[0].startswith("Bearer "):
        raise HTTPException(401)
    if request.url.query:
        raise HTTPException(400)
    async for part in request.stream():
        if part:
            raise HTTPException(400)
    result = await execute_inventory(headers[0][7:], request.app.state.access_verifier,
                                     request.app.state.inventory, chat_only=True)
    try:
        verify_inventory(result)
    except PermissionError:
        raise HTTPException(503) from None
    products = [r for r in result.rows if type(r) is Stock]
    if result.status == "not_found":
        text = "No product found."
    elif result.tool == "get_inventory_summary":
        if result.status == "partial":
            text = "Inventory exceeds the summary limit."
        else:
            row, = result.rows
            if type(row) is not Summary:
                raise HTTPException(503)
            text = (f"{row.totalUnits} units across {row.activeProducts} active products. "
                    f"{row.lowStockProducts} low on stock, {row.outOfStockProducts} out of stock.")
    elif result.tool == "get_product_stock":
        text = "Current stock"
    else:
        text = "Low-stock products" if products else "No low-stock products."
        if result.status == "partial":
            text += f". Showing the first {len(products)} results."
    return dict(status=result.status, text=text, products=products, sources=[],
                retrieved=result.retrieved_at.isoformat().replace("+00:00", "Z"))


def create_chat(settings: Settings | None = None):
    settings = settings or load_settings()
    mode = os.getenv("INVENTRIX_AI_CHAT_MODE")
    if settings.environment == "production" or not settings.public_key or mode not in ("gemini", "inventory"):
        raise RuntimeError("A development chat mode and verification key are required")
    app = create_app(settings)
    app.state.gemini_chat = mode == "gemini"

    @asynccontextmanager
    async def runtime(service):
        started = False
        try:
            async with (gemini_runtime if mode == "gemini" else inventory_runtime)(service):
                started = True
                yield
        except Exception:
            if started:
                raise
            raise RuntimeError("Chat startup failed. Check service configuration and connectivity.") from None

    router = APIRouter(lifespan=runtime)
    if mode == "gemini":
        from evaluation.chat_service import chat

        async def answer(request: Request):
            try:
                async with asyncio.timeout(32):
                    return await chat(request)
            except TimeoutError:
                raise HTTPException(503) from None

        router.add_api_route("/v1/chat", answer, methods=["POST"])
    else:
        router.add_api_route("/v1/chat/inventory", inventory_chat, methods=["POST"])
    app.include_router(router)
    return app

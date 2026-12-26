"""Opt-in loopback demo. Never connect this fixture adapter to a business database."""

from contextlib import asynccontextmanager
from datetime import UTC, datetime
from hashlib import sha256

from fastapi import APIRouter, FastAPI, HTTPException, Request
from pydantic import Field, ValidationError

from app.agents.evidence import TOPICS, extract
from app.agents.workflow import Agent
from app.core.config import Settings, load_settings
from app.main import create_app
from app.retrieval.search import DenseIndex
from app.tools.contracts import (
    LowStockCall, Result, Sku, Stock, StockCall, StrictModel, Summary, SummaryCall,
)
from .corpus import ADMIN, AS_OF, CATALOG, load_registry


class Ask(StrictModel):
    question: str = Field(min_length=1, max_length=500)


class Source(StrictModel):
    sku: Sku
    chunk: str = Field(pattern=r"^[a-f0-9]{64}$")


STOCK = tuple(Stock(sku=sku, name=name, currentStock=qty, minimumStock=minimum)
              for sku, name, qty, minimum in (
                  ("A", "Alpha", 5, 10), ("B", "Beta", 8, 8), ("C", "Gamma", 4, 12)))
SUPPLIERS = {s.supplier_id: s.name for s in CATALOG.suppliers}


async def read_sample(scope, call):
    low = tuple(row for row in STOCK if row.currentStock <= row.minimumStock)
    if isinstance(call, StockCall):
        rows = tuple(row for row in STOCK if row.sku == call.sku)
    elif isinstance(call, LowStockCall):
        rows = low[:call.limit]
    elif isinstance(call, SummaryCall) and scope.role == "admin":
        rows = (Summary(activeProducts=len(STOCK), lowStockProducts=len(low),
                        outOfStockProducts=sum(row.currentStock == 0 for row in STOCK),
                        totalUnits=sum(row.currentStock for row in STOCK)),)
    else:
        raise PermissionError
    return Result(tool=call.tool, rows=rows, retrieved_at=datetime.now(UTC),
                  status="ok" if rows else "not_found")


@asynccontextmanager
async def runtime(app: FastAPI):
    from app.retrieval.embeddings import MiniLM
    from .local_model import planner

    registry = load_registry()
    index = DenseIndex(registry, MiniLM())
    try:
        index.rebuild(ADMIN)
        async with planner() as model:
            staff = ADMIN.model_copy(update={"role": "staff", "document_ids": frozenset()})
            app.state.agents = {
                role: Agent(lambda s=scope: s, model, read_sample, CATALOG, registry, index, AS_OF)
                for role, scope in (("admin", ADMIN), ("staff", staff))
            }
            yield
    finally:
        index.close()


async def chat(request: Request):
    headers = request.headers.getlist("authorization")
    if len(headers) != 1 or not headers[0].startswith("Bearer "):
        raise HTTPException(401)
    verifier = request.app.state.access_verifier
    hosted = getattr(request.app.state, "gemini_chat", False)
    claims = (verifier.verify_gemini if hosted else verifier.verify_demo)(headers[0][7:])
    if request.url.query or request.headers.get("content-type") != "application/json":
        raise HTTPException(400)
    body = bytearray()
    async for part in request.stream():
        if len(body) + len(part) > 4096:
            raise HTTPException(400)
        body.extend(part)
    if sha256(body).hexdigest() != claims.digest:
        raise HTTPException(401)
    agent = request.app.state.agents[claims.role]
    try:
        question = Ask.model_validate_json(body).question
    except ValidationError:
        try:
            source = Source.model_validate_json(body)
        except ValidationError:
            raise HTTPException(400) from None
        if claims.role != "admin":
            raise HTTPException(403)
        allowed = agent.registry.eligible(agent.scope(), sku=source.sku, as_of=AS_OF)
        chunk = allowed.get(source.chunk)
        if not chunk or not any(extract(chunk, source.sku, topic, False) for topic in TOPICS):
            raise HTTPException(404)
        return {"quote": chunk.text}

    if hosted:
        from app.agents.grounded import ask_grounded

        reply = await ask_grounded(agent, request.app.state.generator, question)
        result = reply.answer
    else:
        result = await agent.ask(question)
    if result.status == "rate_limited":
        raise HTTPException(429)
    if result.status in ("timeout", "unavailable"):
        raise HTTPException(503)
    inventory = result.inventory
    products = []
    text = result.text.split(" Coverage: ", 1)[0]
    if result.status == "partial":
        text += "\nSome results could not be confirmed. Review the applicable sources."
    if result.status == "insufficient":
        text = "The available sample agreements do not establish an answer."
    if inventory:
        products = [row for row in inventory.rows if type(row) is Stock]
        if result.route == "STRUCTURED" and inventory.status == "ok":
            if products:
                text = "**Sample stock**"
            elif inventory.rows:
                summary = inventory.rows[0]
                text = (f"**{summary.totalUnits} units** across {summary.activeProducts} products. "
                        f"{summary.lowStockProducts} low on stock, {summary.outOfStockProducts} out of stock.")
            else:
                text = "No low-stock products."
    if hosted and reply.language:
        text = reply.text
    return {
        "text": text, "status": result.status, "products": products,
        "retrieved": inventory.retrieved_at.isoformat().replace("+00:00", "Z") if inventory else None,
        "sources": [{"sku": c.sku, "chunk": c.chunk_id, "supplier": SUPPLIERS[c.supplier_id],
                     "page": c.page, "version": c.version, "comparison": c.comparison}
                    for c in result.citations],
    }


def create_demo(settings: Settings | None = None):
    settings = settings or load_settings()
    if settings.environment == "production" or not settings.public_key:
        raise RuntimeError("Local chat requires development or test mode and a public key")
    app = create_app(settings)
    router = APIRouter(lifespan=runtime)
    router.add_api_route("/v1/chat", chat, methods=["POST"])
    app.include_router(router)
    return app

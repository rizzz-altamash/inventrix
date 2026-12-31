import asyncio
from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel

router = APIRouter()


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    service: Literal["inventrix-ai"] = "inventrix-ai"
    version: str


class Readiness(BaseModel):
    status: Literal["ready", "not_ready", "disabled"]


@router.get("/health")
async def health(request: Request) -> Health:
    return Health(version=request.app.version)


def document_ready(state):
    from ..retrieval.cloud import RECRUITER, WORKSPACE
    from ..uploads import COLLECTION

    return (state.encoder is not None
            and (state.cloud.collection_exists(WORKSPACE) or state.cloud.collection_exists(RECRUITER))
            and (state.uploads is None or state.uploads.client.collection_exists(COLLECTION)))


@router.get("/ready", responses={424: {"model": Readiness}, 503: {"model": Readiness}})
async def readiness(request: Request, response: Response) -> Readiness:
    if not request.app.state.ready:
        response.status_code = 503
        return Readiness(status="not_ready")
    state = request.app.state
    if getattr(state, "ai_enabled", None) is False:
        response.status_code = 424
        return Readiness(status="disabled")
    if getattr(state, "ai_enabled", False):
        try:
            async with asyncio.timeout(2):
                if state.planner is None or state.generator is None:
                    raise RuntimeError
                await state.inventory.command("ping")
                if state.security is not None:
                    await state.security.database.command("ping")
                if state.documents:
                    # Coalesce concurrent checks even if a cloud request outlives its caller.
                    probe = getattr(state, "document_probe", None)
                    if probe is None or probe.done():
                        probe = asyncio.create_task(asyncio.to_thread(document_ready, state))
                        probe.add_done_callback(lambda task: None if task.cancelled() else task.exception())
                        state.document_probe = probe
                    if not await asyncio.shield(probe):
                        raise RuntimeError
        except Exception:
            response.status_code = 503
            return Readiness(status="not_ready")
    return Readiness(status="ready")

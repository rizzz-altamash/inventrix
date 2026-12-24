from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel

router = APIRouter()


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    service: Literal["inventrix-ai"] = "inventrix-ai"
    version: str


class Readiness(BaseModel):
    status: Literal["ready", "not_ready"]


@router.get("/health")
async def health(request: Request) -> Health:
    return Health(version=request.app.version)


@router.get("/ready", responses={503: {"model": Readiness}})
async def readiness(request: Request, response: Response) -> Readiness:
    if not request.app.state.ready:
        response.status_code = 503
        return Readiness(status="not_ready")
    return Readiness(status="ready")

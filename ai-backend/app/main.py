from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from .api.access import router as access_router
from .api.health import router
from .security.access import AccessVerifier
from .core.config import Settings, load_settings
from .core.errors import http_error, validation_error
from .core.logging import request_logger
from .core.middleware import RequestMiddleware


@asynccontextmanager
async def lifespan(service: FastAPI):
    service.state.ready = True
    try:
        yield
    finally:
        service.state.ready = False


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    docs = settings.environment == "development" and settings.docs_enabled
    service = FastAPI(
        title="Inventrix AI",
        version="0.1.0",
        lifespan=lifespan,
        docs_url="/docs" if docs else None,
        openapi_url="/openapi.json" if docs else None,
        redoc_url=None,
        swagger_ui_oauth2_redirect_url=None,
    )
    service.state.ready = False
    service.add_middleware(RequestMiddleware, logger=request_logger(settings.log_level))
    service.state.access_verifier = (
        AccessVerifier(settings.public_key) if settings.public_key else None
    )
    service.add_exception_handler(HTTPException, http_error)
    service.add_exception_handler(RequestValidationError, validation_error)
    service.include_router(router)
    service.include_router(access_router)
    return service


app = create_app()

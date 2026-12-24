import logging
from time import perf_counter
from uuid import uuid4

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .errors import error_response
from .logging import log_request


class RequestMiddleware:
    def __init__(self, app: ASGIApp, logger: logging.Logger):
        self.app = app
        self.logger = logger

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = perf_counter()
        request_id = str(uuid4())
        scope.setdefault("state", {})["request_id"] = request_id
        status = None

        async def send_response(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                headers = MutableHeaders(scope=message)
                headers["X-Request-ID"] = request_id
                headers["Cache-Control"] = "no-store"
            await send(message)

        try:
            await self.app(scope, receive, send_response)
        except Exception:
            if status is not None:
                # A started response cannot be replaced. Suppress private exception details.
                status = 500
                raise RuntimeError("Response interrupted") from None
            await error_response(500, request_id)(scope, receive, send_response)
        finally:
            route = getattr(scope.get("route"), "path", "unmatched")
            log_request(
                self.logger, request_id, scope["method"], route,
                status or 500, (perf_counter() - started) * 1000,
            )

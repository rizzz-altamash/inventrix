from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

ERRORS = {
    400: ("BAD_REQUEST", "Invalid request."),
    401: ("UNAUTHORIZED", "Service authentication required."),
    404: ("NOT_FOUND", "Resource not found."),
    405: ("METHOD_NOT_ALLOWED", "Method not allowed."),
    422: ("VALIDATION_ERROR", "The request could not be validated."),
    429: ("RATE_LIMITED", "Request limit reached. Please retry later."),
    500: ("INTERNAL_ERROR", "An internal error occurred."),
    503: ("SERVICE_UNAVAILABLE", "Service unavailable."),
}


def error_response(status: int, request_id: str) -> JSONResponse:
    code, message = ERRORS.get(status, ("REQUEST_FAILED", "Request failed."))
    return JSONResponse(
        {"error": {"code": code, "message": message, "request_id": request_id}},
        status_code=status,
    )


async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    response = error_response(exc.status_code, request.state.request_id)
    if exc.status_code == 429 and exc.headers:
        delay = exc.headers.get("Retry-After", "")
        if delay.isdecimal() and len(delay) <= 5 and 0 < int(delay) <= 86400:
            response.headers["Retry-After"] = delay
    if exc.status_code == 405 and exc.headers and "Allow" in exc.headers:
        response.headers["Allow"] = exc.headers["Allow"]
    return response


async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    return error_response(422, request.state.request_id)

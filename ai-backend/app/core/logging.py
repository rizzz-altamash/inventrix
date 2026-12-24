import json
import logging
from datetime import UTC, datetime


def request_logger(level: str) -> logging.Logger:
    # Keep Uvicorn from logging raw URLs alongside the sanitized application log.
    logging.getLogger("uvicorn.access").disabled = True
    logger = logging.getLogger("inventrix.ai.requests")
    logger.propagate = False
    logger.setLevel(level)
    if not logger.handlers:
        logger.addHandler(logging.StreamHandler())
    return logger


def log_request(
    logger: logging.Logger, request_id: str, method: str, route: str,
    status: int, duration_ms: float,
) -> None:
    level = logging.ERROR if status >= 500 else logging.INFO
    logger.log(level, json.dumps({
        "timestamp": datetime.now(UTC).isoformat(),
        "level": logging.getLevelName(level),
        "event": "request_completed",
        "request_id": request_id,
        "method": method if method in {"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"} else "OTHER",
        "route": route,
        "status_code": status,
        "duration_ms": round(duration_ms, 3),
    }))

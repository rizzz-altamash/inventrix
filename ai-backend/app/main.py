"""ASGI entry point for the signed Inventrix workspace service."""

import os
from pathlib import Path

from .core.config import Settings
from .factory import create_app
from .workspace import WorkspaceSettings, attach


def build_app():
    local = Path(__file__).resolve().parents[1] / ".env"
    config = WorkspaceSettings(_env_file=None if os.getenv("INVENTRIX_AI_ENVIRONMENT") else local)
    service = create_app(Settings(environment=config.inventrix_ai_environment,
                                  public_key=config.inventrix_ai_public_key,
                                  log_level=config.inventrix_ai_log_level,
                                  docs_enabled=config.inventrix_ai_docs_enabled))
    if config.inventrix_ai_enabled:
        attach(service, config)
    return service


app = build_app()

"""Local cross-service fixture. Replace only the Gemini network request."""

import socket
from unittest.mock import patch

import uvicorn

from app.main import app
from tests.chat_fixtures import synthetic_request


if __name__ == "__main__":
    with socket.socket() as listener, patch("app.providers.gemini.GeminiPlanner.request", synthetic_request):
        listener.bind(("127.0.0.1", 0))
        config = uvicorn.Config(app, access_log=False, log_level="warning")
        server = uvicorn.Server(config)
        print(listener.getsockname()[1], flush=True)
        server.run(sockets=[listener])

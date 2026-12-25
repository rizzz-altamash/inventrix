"""Ephemeral loopback-only runner for synthetic evaluation."""

import asyncio
import os
import secrets
import socket
import subprocess
import time
from contextlib import asynccontextmanager

import httpx

from app.agents.planner import LocalPlanner

from scripts.fetch_qwen import ROOT, verify_install


@asynccontextmanager
async def planner():
    verify_install()
    key = secrets.token_hex(32)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen([
        ROOT / "llama/llama-server.exe", "-m", ROOT / "qwen.gguf",
        "--host", "127.0.0.1", "--port", str(port), "--offline", "--log-disable",
        "--api-key", key, "-c", "4096", "-t", "4", "-np", "1",
    ], env={k: os.environ[k] for k in ("PATH", "SYSTEMROOT") if k in os.environ},
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    try:
        async with httpx.AsyncClient(base_url=f"http://127.0.0.1:{port}", trust_env=False,
                                     headers={"Authorization": f"Bearer {key}"}, timeout=20) as client:
            deadline = time.monotonic() + 30
            while process.poll() is None and time.monotonic() < deadline:
                try:
                    if (await client.get("/health", timeout=1)).is_success:
                        yield LocalPlanner(client)
                        return
                except httpx.TransportError:
                    pass
                await asyncio.sleep(0.2)
            raise RuntimeError("Local model unavailable")
    finally:
        process.kill()
        process.wait(timeout=5)


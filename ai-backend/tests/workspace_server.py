"""Local cross-service fixture. Replace only the Gemini network request."""

import asyncio
import os
import socket
from pymongo import AsyncMongoClient
from app.providers.quota import reserve, RateLimited
from scripts.publish_recruiter import seed
from scripts.setup_uploads import setup
from contextlib import nullcontext
from unittest.mock import Mock, patch
from qdrant_client import QdrantClient
from app.recruiter import Recruiter
from app.retrieval.cloud import publish, RECRUITER

import uvicorn

from app.main import app
from tests.chat_fixtures import SampleEncoder, synthetic_request


async def check_storage(corpus):
    uri = os.environ["INVENTRIX_AI_STATE_URI"]
    inventory = os.environ["MONGODB_READONLY_URI"]
    for target in (uri, inventory):
        if not target.startswith("mongodb://127.0.0.1:") or "replicaSet=inventrix_" not in target:
            raise RuntimeError("Disposable local replica required")
    async with AsyncMongoClient(inventory) as client:
        products = client.get_default_database().recruiter_products
        assert await seed(products, corpus.rows) == 8
        assert await seed(products, corpus.rows) == 0
    async with AsyncMongoClient(uri) as client:
        store = client.get_default_database().quota_fixture
        results = await asyncio.gather(*(reserve(store, "generation", True, 12, 450)
                                         for _ in range(12)), return_exceptions=True)
        assert results.count(None) == 8 and sum(isinstance(r, RateLimited) for r in results) == 4
        for _ in range(4):
            await reserve(store, "generation", False, 12, 450)
        await reserve(store, "embedding", True, 80, 1)
    async with AsyncMongoClient(uri) as client:
        store = client.get_default_database().quota_fixture
        for kind, daily in (("generation", 450), ("embedding", 1)):
            try:
                await reserve(store, kind, False, 12, daily)
            except RateLimited:
                continue
            raise AssertionError("Budget reset on reconnect")


if __name__ == "__main__":
    cloud = QdrantClient(":memory:")
    cloud.create_payload_index = Mock()
    setup(cloud)
    corpus = Recruiter(None, None, None)
    asyncio.run(check_storage(corpus))
    publish(cloud, corpus.registry, corpus.originals(), SampleEncoder(), collection=RECRUITER)
    with (socket.socket() as listener,
          patch("app.providers.gemini.GeminiPlanner.request", synthetic_request),
          patch("app.workspace.gemini_encoder", return_value=nullcontext(SampleEncoder())),
          patch("app.workspace.cloud_client", return_value=nullcontext(cloud))):
        listener.bind(("127.0.0.1", 0))
        config = uvicorn.Config(app, access_log=False, log_level="warning")
        server = uvicorn.Server(config)
        print(listener.getsockname()[1], flush=True)
        server.run(sockets=[listener])

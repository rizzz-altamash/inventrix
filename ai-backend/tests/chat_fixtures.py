"""Offline substitutes for the cloud calls made by the development chat app."""

import json
from contextlib import contextmanager
from unittest.mock import Mock, patch

import numpy as np
from google.genai import types
from qdrant_client import QdrantClient

from app.providers.gemini import FUNCTION
from app.retrieval.cloud import create_snapshot
from app.retrieval.gemini import GeminiEncoder
from evaluation.corpus import ADMIN, load_registry


class SampleEncoder:
    model_id = GeminiEncoder.model_id
    dimension = GeminiEncoder.dimension

    def encode(self, texts):
        values = np.zeros((len(texts), self.dimension))
        for i, text in enumerate(texts):
            values[i, int("delivery" in text.lower())] = 1
        return values

    encode_documents = encode


async def synthetic_request(self, contents, config, usage):
    if config.tools:
        text = contents.lower()
        action = "hybrid" if "low-stock" in text else "delivery" if "delivery" in text else "stock"
        part = {"functionCall": {"name": FUNCTION, "args": {"action": action}}}
    elif "passages" in json.loads(contents):
        part = {"text": "[0]"}
    else:
        part = {"text": json.dumps(json.loads(contents)["facts"])}
    return types.GenerateContentResponse.model_validate({
        "candidates": [{"finishReason": "STOP", "content": {"role": "model", "parts": [part]}}]})


@contextmanager
def sample_cloud():
    db = QdrantClient(":memory:")
    db.create_payload_index = Mock()
    encoder = SampleEncoder()
    try:
        create_snapshot(db, load_registry(), ADMIN, encoder)
        with patch.dict("os.environ", {"QDRANT_URL": "fixture", "QDRANT_READ_API_KEY": "dummy",
                                       "GEMINI_API_KEY": "dummy", "QDRANT_INGEST_API_KEY": "",
                                       "MONGODB_READONLY_URI": ""}), \
                patch("app.retrieval.cloud.cloud_client") as cloud, \
                patch("app.retrieval.gemini.gemini_encoder") as embeddings, \
                patch("app.providers.gemini.GeminiPlanner.request", synthetic_request):
            cloud.return_value.__enter__.return_value = db
            embeddings.return_value.__enter__.return_value = encoder
            yield
    finally:
        db.close()

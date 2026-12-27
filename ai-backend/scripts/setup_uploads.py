"""Create only the temporary PDF collection and its filter indexes."""

import os
from pathlib import Path

from dotenv import dotenv_values
from qdrant_client import models

from app.retrieval.cloud import cloud_client
from app.retrieval.gemini import GeminiEncoder
from app.uploads import COLLECTION


def setup(client):
    if not client.collection_exists(COLLECTION):
        client.create_collection(COLLECTION, vectors_config=models.VectorParams(
            size=GeminiEncoder.dimension, distance=models.Distance.COSINE))
    info = client.get_collection(COLLECTION)
    vectors = info.config.params.vectors
    if (not isinstance(vectors, models.VectorParams) or vectors.size != GeminiEncoder.dimension
            or vectors.distance != models.Distance.COSINE):
        raise ValueError("Unexpected collection configuration")
    for name in ("owner", "document", "expires"):
        kind = models.PayloadSchemaType.INTEGER if name == "expires" else models.PayloadSchemaType.KEYWORD
        if name not in info.payload_schema:
            client.create_payload_index(COLLECTION, name, field_schema=kind, wait=True)
        elif info.payload_schema[name].data_type != kind:
            raise ValueError("Incompatible index")


if __name__ == "__main__":
    try:
        url = os.getenv("QDRANT_URL") or dotenv_values(Path(__file__).resolve().parents[1] / ".env").get("QDRANT_URL")
        with cloud_client(url, os.environ["QDRANT_INGEST_API_KEY"]) as qdrant:
            setup(qdrant)
    except Exception:
        raise SystemExit("Check QDRANT_URL, temporary manage access and collection schema.") from None
    print("Ready:", COLLECTION)

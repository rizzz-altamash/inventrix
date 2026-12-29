"""Gemini Embedding 2 adapter for published documents and authorized queries."""

from contextlib import contextmanager

import httpx
import numpy as np
from google import genai
from google.genai import errors, types

from ..agents.guards import normalize, safe_content
from ..providers.quota import embedding
from ..providers.contracts import RateLimited
from ..providers.gemini import failure_code
from .search import RetrievalError

MODEL = "gemini-embedding-2"


class GeminiEncoder:
    dimension = 768
    model_id = f"{MODEL}:768:search-v1"

    def __init__(self, models):
        self.models = models
        self.requests = 0
        self.inputs = 0
        self.metered_responses = 0
        self.tokens = 0

    def encode(self, texts):
        return self._embed(texts, "task: search result | query: ", 500, documents=False)

    def encode_documents(self, texts):
        return self._embed(texts, "title: none | text: ", 1000, documents=True)

    def _embed(self, texts, prefix, limit, *, documents):
        if not 1 <= len(texts) <= 16 or any(
                not isinstance(t, str) or not t.strip() or len(t) > limit for t in texts):
            raise RetrievalError("Invalid embedding input")
        if documents:
            if not all(safe_content(t) for t in texts):
                raise RetrievalError("Unsafe embedding input")
        else:
            try:
                texts = [normalize(t) for t in texts]
            except (PermissionError, ValueError):
                raise RetrievalError("Unsafe embedding input") from None
        # One Content per input prevents multimodal aggregation into a single vector.
        contents = [types.Content(parts=[types.Part(text=prefix + t)]) for t in texts]
        embedding(len(contents))
        self.requests += 1
        self.inputs += len(contents)
        try:
            result = self.models.embed_content(
                model=MODEL, contents=contents,
                config=types.EmbedContentConfig(output_dimensionality=self.dimension))
            rows = result.embeddings or []
            if result.usage_metadata and result.usage_metadata.total_token_count is not None:
                self.metered_responses += 1
                self.tokens += result.usage_metadata.total_token_count
            if result.truncated or any(r.statistics and r.statistics.truncated for r in rows):
                raise ValueError
            vectors = np.asarray([row.values for row in rows], dtype=np.float64)
            if vectors.shape != (len(texts), self.dimension) or not np.isfinite(vectors).all():
                raise ValueError
            norms = np.linalg.norm(vectors, axis=1, keepdims=True)
            if not np.isfinite(norms).all() or np.any(norms <= 0):
                raise ValueError
            return (vectors / norms).astype(np.float32)
        except errors.APIError as error:
            if error.code == 429:
                raise RateLimited("rate_limited") from None
            raise RetrievalError(failure_code(error)) from None
        except Exception:
            raise RetrievalError("Invalid or unavailable embedding response") from None


@contextmanager
def gemini_encoder(key):
    options = types.HttpOptions(
        base_url="https://generativelanguage.googleapis.com", api_version="v1beta",
        timeout=20000, retry_options=types.HttpRetryOptions(attempts=1), client_args={"trust_env": False})
    with httpx.Client(timeout=15, trust_env=False) as transport:
        options.httpx_client = transport
        with genai.Client(api_key=key, enterprise=False, http_options=options) as client:
            yield GeminiEncoder(client.models)

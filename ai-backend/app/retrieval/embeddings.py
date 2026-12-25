"""Pinned MiniLM inference with no model hub or network calls at runtime."""

from hashlib import file_digest
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
DIRECTORY = Path(__file__).resolve().parents[2] / ".tools" / "minilm"
FILES = {
    "model.onnx": "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452",
    "tokenizer.json": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
}


def verify_files(directory: Path) -> None:
    for name, digest in FILES.items():
        with (directory / name).open("rb") as stream:
            if file_digest(stream, "sha256").hexdigest() != digest:
                raise ValueError("Embedding artifact checksum mismatch")


class MiniLM:
    dimension = 384
    model_id = f"{MODEL}@{REVISION}:mean-v1"

    def __init__(self, directory: Path = DIRECTORY):
        verify_files(directory)
        tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        tokenizer.truncation = None
        tokenizer.padding = None
        self._tokenizer = tokenizer.compile()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self._session = ort.InferenceSession(
            str(directory / "model.onnx"), options, providers=["CPUExecutionProvider"]
        )
        self.tokens = 0

    def encode(self, texts: list[str]) -> np.ndarray:
        if not 1 <= len(texts) <= 16 or any(not t.strip() or len(t) > 1000 for t in texts):
            raise ValueError("Invalid embedding batch")
        ids = [list(item.ids) for item in self._tokenizer.encode_batch(texts)]
        width = max(map(len, ids))
        if width > 256:
            raise ValueError("Embedding input exceeds the token budget")
        tokens = np.zeros((len(ids), width), dtype=np.int64)
        mask = np.zeros_like(tokens)
        for i, row in enumerate(ids):
            tokens[i, :len(row)] = row
            mask[i, :len(row)] = 1
        hidden, = self._session.run(["last_hidden_state"], {
            "input_ids": tokens, "attention_mask": mask, "token_type_ids": np.zeros_like(tokens),
        })
        self.tokens += int(mask.sum())
        weights = mask[..., None].astype(np.float32)
        means = (hidden * weights).sum(axis=1) / weights.sum(axis=1)
        return means / np.maximum(np.linalg.norm(means, axis=1, keepdims=True), 1e-12)

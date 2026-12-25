"""Explicit one-time public model download. No query data or credentials are used."""

from hashlib import file_digest
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryDirectory
from urllib.request import urlopen

from app.retrieval.embeddings import DIRECTORY, FILES, MODEL, REVISION, verify_files


def main():
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=DIRECTORY) as tmp:
        for name, digest in FILES.items():
            target = DIRECTORY / name
            if target.exists():
                with target.open("rb") as handle:
                    if file_digest(handle, "sha256").hexdigest() == digest:
                        continue
                raise ValueError(f"Existing {name} failed verification. Inspect it before replacing.")
            path = "onnx/model.onnx" if name == "model.onnx" else name
            url = f"https://huggingface.co/{MODEL}/resolve/{REVISION}/{path}"
            staged = Path(tmp) / name
            with urlopen(url, timeout=120) as response, staged.open("wb") as output:
                copyfileobj(response, output)
            with staged.open("rb") as handle:
                if file_digest(handle, "sha256").hexdigest() != digest:
                    raise ValueError("Model download failed verification")
            staged.rename(target)
    verify_files(DIRECTORY)
    print("MiniLM artifacts verified")


if __name__ == "__main__":
    main()

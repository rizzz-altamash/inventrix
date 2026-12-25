"""One-time Windows x64 setup for offline synthetic orchestration tests."""

import subprocess
from hashlib import file_digest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1] / ".tools/qwen"
FILES = {
    "qwen.gguf": (
        "https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/"
        "23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf",
        "9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031",
    ),
    "llama.zip": (
        "https://github.com/ggml-org/llama.cpp/releases/download/b13710/"
        "llama-b13710-bin-win-cpu-x64.zip",
        "bcb60afc6f5d6ef4bb534fc150429d91862a2d1596aa6a7994a03464664593b8",
    ),
}


def verify(path, digest):
    with path.open("rb") as handle:
        if file_digest(handle, "sha256").hexdigest() != digest:
            raise ValueError(f"Checksum mismatch for {path.name}")


def verify_install():
    for name, (_, digest) in FILES.items():
        verify(ROOT / name, digest)
    with ZipFile(ROOT / "llama.zip") as archive:
        for member in archive.infolist():
            if not member.is_dir():
                with archive.open(member) as handle:
                    verify(ROOT / "llama" / member.filename, file_digest(handle, "sha256").hexdigest())


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=ROOT) as tmp:
        for name, (url, digest) in FILES.items():
            target = ROOT / name
            if target.exists():
                verify(target, digest)
                continue
            staged = Path(tmp) / name
            subprocess.run(["curl.exe", "-q", "-fsSL", "--max-time", "300", "--retry", "2",
                            "--proto", "=https", url, "-o", staged], check=True)
            verify(staged, digest)
            staged.rename(target)
        if not (ROOT / "llama").exists():
            with ZipFile(ROOT / "llama.zip") as archive:
                archive.extractall(Path(tmp) / "llama")
            (Path(tmp) / "llama").rename(ROOT / "llama")
    verify_install()
    print("Qwen and llama.cpp artifacts verified")


if __name__ == "__main__":
    main()


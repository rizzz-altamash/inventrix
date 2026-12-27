"""Controlled text PDFs with one numbered section per physical page."""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

from .pdf_worker import MAX_BYTES

CHUNK_CHARS = 800
MAX_CHUNKS = 256
CHUNKER = "sections-v1"


class IngestionError(ValueError):
    """Only fixed error codes should leave the ingestion boundary."""


def read_pages(data: bytes) -> list[str]:
    if not isinstance(data, bytes) or not data.startswith(b"%PDF-"):
        raise IngestionError("invalid_pdf")
    if len(data) > MAX_BYTES:
        raise IngestionError("file_limit")
    try:
        worker = subprocess.run(
            [sys.executable, "-I", "-B", str(Path(__file__).with_name("pdf_worker.py"))],
            input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            env={k: os.environ[k] for k in ("SYSTEMROOT", "WINDIR") if k in os.environ},
            timeout=8, check=True,
        )
        pages = json.loads(worker.stdout)
    except subprocess.TimeoutExpired:
        raise IngestionError("extraction_timeout") from None
    except (OSError, subprocess.CalledProcessError, ValueError):
        raise IngestionError("extraction_failed") from None
    if isinstance(pages, str):
        raise IngestionError(pages)
    return pages


def _blocks(lines: list[str], budget: int):
    # Repeat the clause heading on continuation chunks. Keep rows intact.
    heading, *body = lines
    if not body:
        raise IngestionError("empty_clause")
    if "|" in body[0]:
        header, *rows = body
        columns = header.count("|")
        if not rows or any(row.count("|") != columns for row in rows):
            raise IngestionError("invalid_table")
        prefix = heading + "\n" + header
        units, separator = rows, "\n"
    else:
        if any("|" in line for line in body):
            raise IngestionError("unsupported_table")
        prefix = heading
        units, separator = " ".join(body).split(), " "
    current = []
    for unit in units:
        if len(prefix) + 1 + len(unit) > budget:
            raise IngestionError("oversized_unit")
        if len(prefix) + 1 + len(separator.join([*current, unit])) > budget:
            yield prefix + "\n" + separator.join(current)
            current = []
        current.append(unit)
    yield prefix + "\n" + separator.join(current)


def sections(page: str, *, supplier: str, kind: str, version: int, number: int, total: int,
             coverage: str, workspace: bool = False):
    lines = [line.strip() for line in page.splitlines() if line.strip()]
    title = "SUPPLY AGREEMENT" if kind == "agreement" else "PRODUCT CATALOG"
    expected = [f"{title} / V{version}", supplier, coverage]
    if len(lines) < 7 or [" ".join(line.split()) for line in lines[:3]] != expected:
        raise IngestionError("document_mismatch")
    footer = "INVENTRIX" if workspace else "INVENTRIX / SYNTHETIC FIXTURE"
    if " ".join(lines[-1].split()) != f"{footer} Page {number} of {total}":
        raise IngestionError("page_mismatch")
    section = lines[3]
    if not section.startswith(f"Section {number} - ") or len(section) > 160:
        raise IngestionError("unsupported_layout")
    clauses = []
    for line in lines[4:-1]:
        if re.match(r"^\d+\.\d+\s+", line):
            clauses.append([line])
        elif clauses:
            clauses[-1].append(line)
        else:
            raise IngestionError("unsupported_layout")

    # Keep adjacent clauses and their exceptions together whenever they fit.
    text = section
    for clause in clauses:
        for block in _blocks(clause, CHUNK_CHARS - len(section) - 1):
            if len(text) + len(block) + 1 > CHUNK_CHARS:
                yield section, text
                text = section
            text += "\n" + block
    yield section, text

"""One bounded extraction per subprocess. Only page text crosses stdout."""

import json
import logging
import sys
from io import BytesIO

from pypdf import PdfReader, apply_configuration

MAX_BYTES = 2 * 1024 * 1024
MAX_PAGES = 24
MAX_PAGE_CHARS = 12000


def extract(data: bytes) -> list[str]:
    if len(data) > MAX_BYTES or not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
        raise ValueError("invalid_pdf")
    with apply_configuration(
        maximum_declared_stream_length=MAX_BYTES,
        zlib_maximum_output_length=4 * MAX_BYTES,
        stream_decoding_work_maximum_length=8 * MAX_BYTES,
        # This counts dictionary entries across pages, not physical pages.
        page_tree_maximum_page_entries=MAX_PAGES * 64,
        jbig2dec_binary=None,
    ):
        reader = PdfReader(BytesIO(data), strict=True, xref_stream_maximum_entries=10000)
        if reader.is_encrypted:
            raise ValueError("encrypted")
        root = reader.root_object
        if any(key in root for key in ("/OpenAction", "/AA", "/AcroForm", "/Names")):
            raise ValueError("unsupported_pdf")
        if not 1 <= len(reader.pages) <= MAX_PAGES:
            raise ValueError("page_limit")
        pages = []
        for page in reader.pages:
            if "/AA" in page or "/Annots" in page:
                raise ValueError("unsupported_pdf")
            text = page.extract_text()
            if not text.strip() or "\ufffd" in text:
                raise ValueError("unreadable_page")
            if len(text) > MAX_PAGE_CHARS:
                raise ValueError("text_limit")
            pages.append(text)
        return pages


if __name__ == "__main__":
    if sys.platform == "linux":
        import resource
        resource.setrlimit(resource.RLIMIT_AS, (192 * 1024 ** 2, 192 * 1024 ** 2))
        resource.setrlimit(resource.RLIMIT_CPU, (6, 7))
    logging.disable(logging.CRITICAL)
    try:
        result = extract(sys.stdin.buffer.read(MAX_BYTES + 1))
    except Exception as exc:
        safe = {"encrypted", "unsupported_pdf", "page_limit", "unreadable_page", "text_limit"}
        result = str(exc) if str(exc) in safe else "invalid_pdf"
    print(json.dumps(result))

from contextlib import chdir
from pathlib import Path
from tempfile import TemporaryDirectory

import pytest

from app.core.config import load_settings


def test_defaults_ignore_dotenv(monkeypatch):
    for field in ("ENVIRONMENT", "LOG_LEVEL", "DOCS_ENABLED"):
        monkeypatch.delenv(f"INVENTRIX_AI_{field}", raising=False)
    # Avoid pytest's shared per-user temp directory across Windows security contexts.
    with TemporaryDirectory(prefix="inventrix-ai-") as directory, chdir(directory):
        Path(".env").write_text("INVENTRIX_AI_ENVIRONMENT=production", encoding="utf-8")
        settings = load_settings()
    assert settings.environment == "development"
    assert settings.log_level == "INFO"
    assert settings.docs_enabled


@pytest.mark.parametrize("field", ["ENVIRONMENT", "LOG_LEVEL", "DOCS_ENABLED"])
def test_invalid_config(field, monkeypatch):
    monkeypatch.setenv(f"INVENTRIX_AI_{field}", "private-fixture-value")
    with pytest.raises(RuntimeError, match="^Invalid Inventrix AI configuration$"):
        load_settings()

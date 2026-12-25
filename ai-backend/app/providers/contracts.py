from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from ..agents.planner import Action
from ..tools.contracts import StrictModel


class GeminiSettings(BaseSettings):
    """Explicit process configuration. Do not read dotenv files or infer a billing project."""

    model_config = SettingsConfigDict(env_prefix="GEMINI_", env_file=None, hide_input_in_errors=True)
    api_key: SecretStr = Field(repr=False, exclude=True)
    model: Literal["gemini-3.5-flash-lite"] = "gemini-3.5-flash-lite"
    timeout_seconds: int = Field(default=8, ge=1, le=10)
    max_output_tokens: int = Field(default=128, ge=64, le=256)
    rpm: int = Field(default=5, ge=1, le=60)
    daily_limit: int = Field(default=50, ge=1, le=5000)

    @field_validator("api_key")
    @classmethod
    def present(cls, value):
        raw = value.get_secret_value()
        if not raw or not raw.isascii() or not raw.isprintable() or " " in raw:
            raise ValueError("Invalid server key")
        return value


class Decision(StrictModel):
    action: Action


class ProviderFailure(Exception):
    """A safe failure code. Never retain provider messages, prompts or credentials."""


class RateLimited(ProviderFailure):
    pass

from typing import Literal

from pydantic import ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="INVENTRIX_AI_", env_file=None, hide_input_in_errors=True
    )

    environment: Literal["development", "test", "production"] = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    docs_enabled: bool = True
    public_key: str = ""


def load_settings() -> Settings:
    try:
        return Settings()
    except ValidationError:
        raise RuntimeError("Invalid Inventrix AI configuration") from None

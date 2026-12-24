"""Environment-driven application configuration."""

from __future__ import annotations

from functools import lru_cache
import os
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "SmartPredict AI API"
    app_version: str = "1.0.0"
    environment: str = "development"
    api_prefix: str = ""
    host: str = "0.0.0.0"
    port: int = Field(default=8000, ge=1, le=65535)

    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )

    log_level: str = "INFO"
    max_batch_size: int = Field(default=100, ge=1, le=500)
    max_request_body_bytes: int = Field(default=1_048_576, ge=1024, le=10_485_760)

    data_path: str = "data/student_data.csv"
    model_dir: str = "artifacts"

    enable_history: bool = True
    database_url: str | None = None
    history_db_path: str = "data/predictions_history.db"
    history_retention_days: int = Field(default=90, ge=1, le=3650)
    history_max_records: int = Field(default=500, ge=10, le=10_000)

    @field_validator("api_prefix", mode="before")
    @classmethod
    def normalize_api_prefix(cls, value: str | None) -> str:
        if not value:
            return ""
        cleaned = str(value).strip().rstrip("/")
        if not cleaned:
            return ""
        return cleaned if cleaned.startswith("/") else f"/{cleaned}"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            origins = [item.strip().rstrip("/") for item in value.split(",") if item.strip()]
            return origins
        return [str(item).strip().rstrip("/") for item in value if str(item).strip()]

    @field_validator("environment")
    @classmethod
    def normalize_environment(cls, value: str) -> str:
        return value.strip().lower()

    def resolve_path(self, raw_path: str) -> Path:
        path = Path(raw_path)
        if path.is_absolute():
            return path
        return (BACKEND_ROOT / path).resolve()

    @property
    def resolved_data_path(self) -> Path:
        return self.resolve_path(self.data_path)

    @property
    def resolved_model_dir(self) -> Path:
        return self.resolve_path(self.model_dir)

    @property
    def resolved_history_db_path(self) -> Path:
        return self.resolve_path(self.history_db_path)

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    # Auto-configure safe defaults when running on Vercel without manual env vars
    if os.getenv("VERCEL"):
        if not settings.api_prefix:
            settings.api_prefix = "/api"
        if settings.environment == "development":
            settings.environment = "production"
        if not settings.database_url:
            settings.enable_history = False
        for vercel_host in (
            os.getenv("VERCEL_URL"),
            os.getenv("VERCEL_PROJECT_PRODUCTION_URL"),
        ):
            if vercel_host:
                origin = f"https://{vercel_host.strip().rstrip('/')}"
                if origin not in settings.cors_origins:
                    settings.cors_origins.append(origin)
    return settings

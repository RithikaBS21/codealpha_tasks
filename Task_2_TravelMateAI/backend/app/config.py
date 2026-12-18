"""
Application configuration loaded from environment variables using Pydantic Settings.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Typed configuration for TravelMate AI backend."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="TravelMate AI")
    app_env: str = Field(default="development")
    debug: bool = Field(default=False)

    host: str = Field(default="0.0.0.0")
    port: int = Field(default=8000)

    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173"
    )

    database_url: str = Field(
        default=f"sqlite:///{(BASE_DIR / 'data' / 'travelmate.db').as_posix()}"
    )
    faq_seed_path: str = Field(
        default=str(BASE_DIR / "data" / "faqs.json")
    )

    # Similarity thresholds (initial experimental defaults, tuned on validation set)
    similarity_high_threshold: float = Field(default=0.65, ge=0.0, le=1.0)
    similarity_moderate_threshold: float = Field(default=0.35, ge=0.0, le=1.0)
    ambiguity_margin: float = Field(default=0.05, ge=0.0, le=0.5)

    # Input & request limits
    max_question_length: int = Field(default=500, ge=20, le=2000)
    max_request_body_bytes: int = Field(default=1_048_576, ge=1024)
    rate_limit_requests_per_minute: int = Field(default=60, ge=5)

    # Admin authentication settings
    admin_username: str = Field(default="")
    admin_password: str = Field(default="")
    auth_secret_key: str = Field(default="")
    token_expiry_minutes: int = Field(default=120, ge=5, le=1440)

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def admin_auth_configured(self) -> bool:
        """Return True only when secure admin credentials and signing key are set."""
        return bool(
            self.admin_username.strip()
            and self.admin_password.strip()
            and len(self.auth_secret_key.strip()) >= 16
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()

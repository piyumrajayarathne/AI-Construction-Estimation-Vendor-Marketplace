from functools import lru_cache
from pathlib import Path

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.exc import ArgumentError
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "local"
    jwt_secret: str = "change-me-in-local-only"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    database_url: str
    upload_dir: str = str(Path("./uploads").resolve())
    cors_origins: str = "http://localhost:43123,http://127.0.0.1:43123"
    llm_enabled: bool = False
    openai_api_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    @model_validator(mode="after")
    def require_postgresql(self):
        try:
            url = make_url(self.database_url)
        except (ArgumentError, TypeError, ValueError) as exc:
            raise ValueError("DATABASE_URL must be a valid PostgreSQL connection URL.") from exc
        if url.drivername not in ("postgresql", "postgresql+psycopg2"):
            raise ValueError("DATABASE_URL must use PostgreSQL with the psycopg2 driver.")
        if not url.host or not url.database:
            raise ValueError("DATABASE_URL must include a PostgreSQL host and database name.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()

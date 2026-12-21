from pathlib import Path
from typing import List
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parents[2]
_WEAK_SECRET_VALUES = {
    "",
    "secret",
    "changeme",
    "change-me",
    "change-me-in-production",
    "supersecretjwtsecretkeyforcollegesmartcampusapp",
    "super-secret-campus-jwt-key-2026-very-secure-key",
}


class Settings(BaseSettings):
    PROJECT_NAME: str = "Integrated Institute Information System (IIIS)"
    ENVIRONMENT: str = "development"
    API_V1_STR: str = "/api/v1"

    # Double-JWT Authentication (distinct secrets loaded strictly from env)
    ACCESS_JWT_SECRET: str = ""
    REFRESH_JWT_SECRET: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    DATABASE_URL: str = ""

    # Strict CORS allowlist (comma-separated origins; wildcard '*' disallowed)
    CORS_ALLOWED_ORIGINS: str = "http://localhost:8081,http://127.0.0.1:8081,http://localhost:19006"
    TRUST_PROXY_HEADERS: bool = False
    MAX_CONCURRENT_REQUESTS: int = 64

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=str(_BACKEND_DIR / ".env"),
        extra="ignore",
    )

    @field_validator("ENVIRONMENT")
    @classmethod
    def normalize_env(cls, v: str) -> str:
        return (v or "development").strip().lower()

    @model_validator(mode="after")
    def validate_security_config(self) -> "Settings":
        if not self.DATABASE_URL or not self.DATABASE_URL.strip():
            raise ValueError("DATABASE_URL must be configured in environment/.env")

        for name, val in (
            ("ACCESS_JWT_SECRET", self.ACCESS_JWT_SECRET),
            ("REFRESH_JWT_SECRET", self.REFRESH_JWT_SECRET),
        ):
            clean = (val or "").strip()
            if not clean or clean.lower() in _WEAK_SECRET_VALUES or len(clean) < 32:
                raise ValueError(
                    f"{name} must be set to a strong secret (>= 32 chars) and not a weak placeholder."
                )

        if self.ACCESS_JWT_SECRET.strip() == self.REFRESH_JWT_SECRET.strip():
            raise ValueError("ACCESS_JWT_SECRET and REFRESH_JWT_SECRET must be distinct secrets.")

        if self.ACCESS_TOKEN_EXPIRE_MINUTES > 60 and self.ENVIRONMENT == "production":
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES must be <= 60 in production.")

        origins = self.cors_origins_list
        if "*" in origins:
            raise ValueError("Wildcard '*' is forbidden in CORS_ALLOWED_ORIGINS.")

        return self

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip().rstrip("/") for o in (self.CORS_ALLOWED_ORIGINS or "").split(",") if o.strip()]


settings = Settings()

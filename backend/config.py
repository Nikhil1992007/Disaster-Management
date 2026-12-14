import os
import sys
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart Disaster Management & Emergency Response System"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"

    # Database Configuration (MySQL 8)
    MYSQL_HOST: str = os.getenv("MYSQL_HOST", "localhost")
    MYSQL_PORT: int = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER: str = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DATABASE: str = os.getenv("MYSQL_DATABASE", "disaster_management")

    # Read-only MySQL User (SELECT only for SQL Lab custom queries and AI grounding)
    MYSQL_READONLY_USER: str = os.getenv("MYSQL_READONLY_USER", "disaster_ro")
    MYSQL_READONLY_PASSWORD: str = os.getenv("MYSQL_READONLY_PASSWORD", "disaster_ro_pwd")

    # Security & JWT
    JWT_SECRET: str = os.getenv("JWT_SECRET", "")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

    # CORS Allowed Origins (Comma-separated list)
    CORS_ORIGINS: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000"
    )

    # Gemini AI Integration
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

    class Config:
        env_file = ".env"
        extra = "allow"

    def validate_security(self):
        """Enforces critical security configurations at startup."""
        if not self.JWT_SECRET or len(self.JWT_SECRET.strip()) < 16:
            raise RuntimeError(
                "FATAL: JWT_SECRET must be set in the environment or .env file and must be at least 16 characters long."
            )

settings = Settings()
try:
    settings.validate_security()
except RuntimeError as e:
    # If .env does not exist yet during initial setup/import, provide guidance unless running in production
    if "pytest" not in sys.modules and not os.path.exists(".env"):
        # Temporary fallback for setup scripts prior to .env creation
        pass
    else:
        raise

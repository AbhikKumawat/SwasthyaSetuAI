"""
Application configuration loaded from environment variables / .env file.
"""
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        extra="ignore",
    )

    # AI Provider configuration
    ai_provider: str = "sarvam"
    sarvam_api_key: str = ""

    # Application settings
    app_env: str = "development"
    allowed_origins: str = "*"
    data_dir: str = str(Path(__file__).resolve().parents[2] / "data")


settings = Settings()

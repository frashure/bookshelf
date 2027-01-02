from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://bookshelf:bookshelf@db:5432/bookshelf"
    # New multi-user accounts: "alice:pass1,bob:pass2". Falls back to a single "admin"
    # account from admin_password (legacy single-user config) if unset, so an existing
    # .env keeps working unmodified.
    initial_users: str = ""
    admin_password: str | None = None
    session_secret: str
    session_cookie_name: str = "bookshelf_session"
    session_max_age_seconds: int = 60 * 60 * 24 * 30
    session_cookie_secure: bool = False

    # Where cover images are kept. Must be a mounted volume: anything else is lost when the
    # container is recreated, so storing covers stays off until this is set.
    covers_dir: str = ""

    google_books_api_key: str | None = None
    cors_origins: list[str] = ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    return Settings()

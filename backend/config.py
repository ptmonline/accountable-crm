"""Settings, read from environment variables each time they're needed, so tests can change them.

Nothing here reads `.env`: the npm scripts load it into the environment for the app and the
seed, and the tests set their own settings.
"""

import os
from datetime import date
from pathlib import Path

from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parent.parent


class MissingSetting(SystemExit):
    """Stops the app or a command with a message naming the setting, without a traceback."""


def require(name: str) -> str:
    """The setting's value, or a stop naming it when it's missing or empty."""
    value = os.environ.get(name, "").strip()
    if not value:
        raise MissingSetting(f"{name} isn't set. Add it to .env.")
    return value


def database_url() -> str:
    """DATABASE_URL, ready for SQLAlchemy.

    Supabase gives `postgresql://`, which SQLAlchemy would read as psycopg2, so it gets the
    psycopg (version 3) driver. A relative SQLite path is taken from the repo root.
    """
    url = require("DATABASE_URL")
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return _sqlite_from_root(url)


def _sqlite_from_root(url: str) -> str:
    parsed = make_url(url)
    if parsed.get_backend_name() != "sqlite" or not parsed.database:
        return url
    path = Path(parsed.database)
    if parsed.database == ":memory:" or path.is_absolute():
        return url
    return parsed.set(database=str(ROOT / path)).render_as_string(hide_password=False)


def is_sqlite() -> bool:
    return make_url(database_url()).get_backend_name() == "sqlite"


def supabase_url() -> str:
    return require("SUPABASE_URL").rstrip("/")


def publishable_key() -> str:
    return require("SUPABASE_PUBLISHABLE_KEY")


def test_sign_in() -> bool:
    """ACCOUNTABLE_TEST_SIGN_IN turns on the made-up users (decision 16)."""
    value = os.environ.get("ACCOUNTABLE_TEST_SIGN_IN", "").strip().lower()
    return value in {"1", "true", "yes"}


def fixed_today() -> date | None:
    """ACCOUNTABLE_TODAY (YYYY-MM-DD) fixes "today" for the tests."""
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None

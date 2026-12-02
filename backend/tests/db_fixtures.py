"""The database fixtures: each test gets a fresh, migrated SQLite database and a fixed today.

The migrations run once per test session onto a template file, which is copied for each
test, so they don't slow every test down. The settings come only from here: whatever the
shell or `.env` holds for Supabase is removed, so no test can reach it.
"""

import shutil
from collections.abc import Generator
from datetime import date
from pathlib import Path

import pytest

from backend import db, migrate

TODAY = date(2026, 11, 27)
SUPABASE_SETTINGS = ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path}"


@pytest.fixture(scope="session")
def migrated_template(tmp_path_factory) -> Path:
    """A database file with every migration applied, made once per test session."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("DATABASE_URL", sqlite_url(path))
        migrate.upgrade()
        db.dispose_engines()
    return path


@pytest.fixture(autouse=True)
def fresh_database(migrated_template, tmp_path, monkeypatch) -> Generator[Path]:
    path = tmp_path / "test.db"
    shutil.copyfile(migrated_template, path)
    monkeypatch.setenv("DATABASE_URL", sqlite_url(path))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    for name in SUPABASE_SETTINGS:
        monkeypatch.delenv(name, raising=False)
    yield path
    db.dispose_engines()


@pytest.fixture
def conn():
    """A connection in one transaction, committed when the test ends."""
    with db.transaction() as connection:
        yield connection

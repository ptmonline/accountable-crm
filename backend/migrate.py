"""Applies the migrations the database hasn't had yet (backend/migrations), set up in code."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect

from backend import db

MIGRATIONS = Path(__file__).resolve().parent / "migrations"


class UnmigratedDatabase(SystemExit):
    """Stops the app with a message, without a traceback."""


def upgrade() -> bool:
    """Brings the database at DATABASE_URL up to the latest migration.

    Returns whether it had no tables before, so the caller knows to load the sample data.
    """
    engine = db.get_engine()
    with engine.connect() as connection:
        tables = inspect(connection).get_table_names()
        if tables and "alembic_version" not in tables:
            raise UnmigratedDatabase(_made_before_migrations(engine))
        connection.commit()  # end the inspection's transaction, so each migration has its own
        settings = Config()
        settings.set_main_option("script_location", str(MIGRATIONS))
        settings.attributes["connection"] = connection
        command.upgrade(settings, "head")
        connection.commit()
    return not tables


def _made_before_migrations(engine: Engine) -> str:
    """Tables from before the migrations lack users and who-added columns, so they can't be
    marked as migrated. The old SQLite files are disposable: deleting one starts afresh."""
    url = engine.url
    where = url.database if url.get_backend_name() == "sqlite" else url.host
    return (
        f"The database at {where} was made before the migrations and can't be upgraded. "
        "Delete the file, or point DATABASE_URL at an empty database, and start again."
    )

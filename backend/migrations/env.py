"""Alembic's environment, set up in code by backend/migrate.py (there's no alembic.ini).

It runs on the connection migrate.py opens to DATABASE_URL. SQLite can't alter most of a
table in place, so on SQLite the operations run in batch mode, which copies the table.
"""

from alembic import context
from sqlalchemy import Connection

from backend import db


def _run(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=db.metadata,
        render_as_batch=connection.dialect.name == "sqlite",
        transaction_per_migration=True,
    )
    with context.begin_transaction():
        context.run_migrations()


_run(context.config.attributes["connection"])

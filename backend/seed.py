"""`python -m backend.seed` (or `npm run seed`): resets the database to the sample data.

It brings the tables up to date, then empties the five record tables in place and refills
them in one transaction, so it works while the app is running. `users` is kept: it's the
app's copy of who has signed in, not sample data. Everyone shares the Postgres database, so
there it names the host and asks first.
"""

from collections.abc import Callable

from sqlalchemy import Connection, delete, func, insert, select
from sqlalchemy.engine import make_url

from backend import clock, config, db, migrate
from backend.sample_data import build

QUESTION = "Reset it to the sample data for everyone? Type yes to go on. "


def load_sample_data() -> dict[str, int]:
    """Replaces every record with the sample data. Returns the row counts."""
    rows = build(clock.today())
    with db.transaction() as conn:
        for table in reversed(db.ALL_TABLES):
            conn.execute(delete(table))
        for table in db.ALL_TABLES:
            conn.execute(insert(table), rows[table.name])
        if conn.dialect.name == "postgresql":
            _move_id_sequences(conn, rows)
    return {name: len(items) for name, items in rows.items()}


def _move_id_sequences(conn: Connection, rows: dict[str, list[dict]]) -> None:
    """The sample data sets its own ids, which Postgres's sequences don't follow.

    Without this, the first record anyone adds would get id 1 and collide.
    """
    for table in db.ALL_TABLES:
        ids = [row["id"] for row in rows[table.name]]
        if ids:
            sequence = func.pg_get_serial_sequence(table.name, "id")
            conn.execute(select(func.setval(sequence, max(ids))))


def describe_database() -> str:
    """The host, or the SQLite file, never the password."""
    url = make_url(config.database_url())
    return url.host or url.database or url.render_as_string(hide_password=True)


def confirmed(ask: Callable[[str], str] | None = None) -> bool:
    """SQLite files are the tests' own and reset without asking; Postgres is everyone's."""
    if config.is_sqlite():
        return True
    print(f"This resets the database at {describe_database()}.")
    try:
        return (ask or input)(QUESTION).strip() == "yes"
    except EOFError:
        return False


def main() -> None:
    if not confirmed():
        print("Stopped. Nothing was changed.")
        return
    migrate.upgrade()
    counts = load_sample_data()
    summary = ", ".join(
        f"{count} {name.replace('_', ' ')}" for name, count in counts.items()
    )
    print(f"Reset {describe_database()} to the sample data: {summary}.")


if __name__ == "__main__":
    main()

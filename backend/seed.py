"""`python -m backend.seed` (or `npm run seed`): resets the database to the sample data.

It empties every table in place and refills it in one transaction. It never deletes the
database file, so it works while the app is running, and on Windows.
"""

from sqlalchemy import delete, insert

from backend import clock, config, db
from backend.sample_data import build


def load_sample_data() -> dict[str, int]:
    """Replaces everything in the database with the sample data. Returns the row counts."""
    db.create_all()
    rows = build(clock.today())
    with db.transaction() as conn:
        for table in reversed(db.ALL_TABLES):
            conn.execute(delete(table))
        for table in db.ALL_TABLES:
            conn.execute(insert(table), rows[table.name])
    return {name: len(items) for name, items in rows.items()}


def main() -> None:
    counts = load_sample_data()
    summary = ", ".join(
        f"{count} {name.replace('_', ' ')}" for name, count in counts.items()
    )
    print(f"Reset {config.db_path()} to the sample data: {summary}.")


if __name__ == "__main__":
    main()

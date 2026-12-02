"""The database: the engine, the tables, and a transaction helper.

SQLAlchemy Core only, on Postgres in use and SQLite in the tests. Foreign keys are on, and
nothing cascades in SQL: the delete rules live in services/deletes.py. The migrations in
backend/migrations make the tables; these definitions are what the code queries.
"""

from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    false,
    insert,
)
from sqlalchemy.engine import make_url

from backend import config

metadata = MetaData()


users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),  # the Supabase user id
    Column("name", String),
    Column("email", String, nullable=False),
    Column("last_seen_at", DateTime, nullable=False),
)


def _timestamps() -> list[Column]:
    """When the record was added and last changed, and by whom (empty for the sample data)."""
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
        Column("created_by", String, ForeignKey("users.id")),
        Column("updated_by", String, ForeignKey("users.id")),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", Integer, ForeignKey("organizations.id"), index=True),
    Column("status", String, nullable=False, server_default="lead"),
    *_timestamps(),
    CheckConstraint(
        "status IN ('lead', 'qualified', 'customer')", name="contact_status"
    ),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id"),
        nullable=False,
        index=True,
    ),
    Column("main_contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Float, nullable=False),
    *_timestamps(),
    CheckConstraint("value >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    CheckConstraint(
        "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
        name="deal_stage",
    ),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default=false()),
    *_timestamps(),
    CheckConstraint("type IN ('note', 'call', 'email')", name="activity_type"),
    CheckConstraint(
        "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activity_link"
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), nullable=False, index=True),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
)

# The five record tables, in the order they're filled. `users` is apart: the seed keeps it.
ALL_TABLES = [organizations, contacts, deals, activities, stage_changes]

_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    """One engine per DATABASE_URL, made on first use."""
    url = config.database_url()
    if url not in _engines:
        _engines[url] = _make_engine(url)
    return _engines[url]


def _make_engine(url: str) -> Engine:
    if make_url(url).get_backend_name() == "sqlite":
        return _make_sqlite_engine(url)
    # Supabase's session pooler allows few connections; pre-ping recovers dropped ones.
    return create_engine(url, pool_size=5, max_overflow=0, pool_pre_ping=True)


def _make_sqlite_engine(url: str) -> Engine:
    """Creates the file's folder if it's missing, and turns foreign keys on."""
    database = make_url(url).database
    if database and database != ":memory:":
        Path(database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        url, connect_args={"check_same_thread": False, "timeout": 15}
    )

    @event.listens_for(engine, "connect")
    def _turn_on_foreign_keys(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()

    return engine


def dispose_engines() -> None:
    """Closes every pooled connection (used by tests that reopen a database)."""
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def insert_row(conn: Connection, table: Table, values: dict[str, Any]) -> int:
    """Inserts one row and returns the id the database gave it."""
    primary_key = conn.execute(insert(table).values(**values)).inserted_primary_key
    if primary_key is None:
        raise RuntimeError(f"The insert into {table.name} returned no id")
    return primary_key[0]


@contextmanager
def transaction() -> Generator[Connection]:
    """A connection inside one transaction: committed on success, rolled back on error."""
    with get_engine().begin() as connection:
        yield connection

"""The database: the engine, the five tables, and a transaction helper.

SQLAlchemy Core only. Foreign keys are on, and nothing cascades in SQL:
the delete rules live in services/deletes.py.
"""

from collections.abc import Generator
from contextlib import contextmanager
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
    insert,
)

from backend import config

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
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
    Column("done", Boolean, nullable=False, server_default="0"),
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

ALL_TABLES = [organizations, contacts, deals, activities, stage_changes]

_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    """One engine per database file, made on first use. Creates the data folder if it's missing."""
    path = config.db_path()
    key = str(path)
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(
            f"sqlite:///{path}",
            connect_args={"check_same_thread": False, "timeout": 15},
        )

        @event.listens_for(engine, "connect")
        def _turn_on_foreign_keys(dbapi_connection, _record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys = ON")
            cursor.close()

        _engines[key] = engine
    return _engines[key]


def dispose_engines() -> None:
    """Closes every pooled connection (used by tests that reopen a database)."""
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def create_all() -> None:
    metadata.create_all(get_engine())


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

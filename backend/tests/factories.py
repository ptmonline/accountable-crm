"""Small helpers that insert records straight into the database for tests."""

from datetime import date, datetime
from typing import Any

from sqlalchemy import Connection, Table, select

from backend.db import (
    activities,
    contacts,
    deals,
    insert_row,
    organizations,
    stage_changes,
)
from backend.rules import USUAL_PROBABILITY

STAMP = datetime(2026, 11, 1, 9, 0)


def _insert(conn: Connection, table: Table, **values: Any) -> int:
    if "created_at" in table.c:
        values = {"created_at": STAMP, "updated_at": STAMP, **values}
    return insert_row(conn, table, values)


def make_org(conn: Connection, name: str = "Northwind Traders", **values: Any) -> int:
    return _insert(conn, organizations, name=name, **values)


def make_contact(conn: Connection, name: str = "Ada Lovelace", **values: Any) -> int:
    return _insert(conn, contacts, name=name, **{"status": "lead", **values})


def make_deal(
    conn: Connection,
    organization_id: int,
    name: str = "Big deal",
    stage: str = "New",
    **values: Any,
) -> int:
    defaults = {
        "value": 10_000,
        "probability": USUAL_PROBABILITY[stage],
        "position": 1024.0,
    }
    return _insert(
        conn,
        deals,
        name=name,
        organization_id=organization_id,
        stage=stage,
        **{**defaults, **values},
    )


def make_activity(
    conn: Connection,
    contact_id: int | None = None,
    deal_id: int | None = None,
    occurred_at: datetime = STAMP,
    **values: Any,
) -> int:
    defaults = {"type": "note", "description": "Spoke about the renewal", "done": False}
    return _insert(
        conn,
        activities,
        contact_id=contact_id,
        deal_id=deal_id,
        occurred_at=occurred_at,
        **{**defaults, **values},
    )


def make_stage_change(
    conn: Connection, deal_id: int, from_stage: str, to_stage: str, changed_at: datetime
) -> int:
    return _insert(
        conn,
        stage_changes,
        deal_id=deal_id,
        from_stage=from_stage,
        to_stage=to_stage,
        changed_at=changed_at,
    )


def row(conn: Connection, table, record_id: int):
    return conn.execute(select(table).where(table.c.id == record_id)).first()


def count(conn: Connection, table) -> int:
    return len(conn.execute(select(table.c.id)).all())


def d(text: str) -> date:
    return date.fromisoformat(text)

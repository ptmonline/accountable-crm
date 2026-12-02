"""Search: finds organizations, contacts and deals whose name contains the text typed.

The filtering is done in Python rather than SQL, so it ignores case the same way on SQLite
and Postgres, letters like "Ö" included, and `%` and `_` are taken literally. At hundreds
of records that's fast, and the tables already load every record the same way.
"""

from collections.abc import Iterable
from typing import Any

from sqlalchemy import Connection, select

from backend.db import contacts, deals, organizations

PER_GROUP = 5


def search(conn: Connection, text: str) -> dict[str, list[dict[str, Any]]]:
    wanted = text.strip().casefold()
    if not wanted:
        return {"organizations": [], "contacts": [], "deals": []}
    return {
        "organizations": _best(_organizations(conn), wanted),
        "contacts": _best(_contacts(conn), wanted),
        "deals": _best(_deals(conn), wanted),
    }


def _best(records: Iterable[dict[str, Any]], wanted: str) -> list[dict[str, Any]]:
    """The first few whose name contains the text: names that start with it first."""
    matches = [r for r in records if wanted in r["name"].casefold()]
    matches.sort(key=lambda r: _rank(r, wanted))
    return matches[:PER_GROUP]


def _rank(record: dict[str, Any], wanted: str) -> tuple[bool, str, int]:
    name = record["name"].casefold()
    return (not name.startswith(wanted), name, record["id"])


def _organizations(conn: Connection) -> list[dict[str, Any]]:
    query = select(organizations.c.id, organizations.c.name, organizations.c.industry)
    return [dict(row._mapping) for row in conn.execute(query)]


def _contacts(conn: Connection) -> list[dict[str, Any]]:
    query = select(
        contacts.c.id,
        contacts.c.name,
        organizations.c.name.label("organization_name"),
    ).select_from(contacts.outerjoin(organizations))
    return [dict(row._mapping) for row in conn.execute(query)]


def _deals(conn: Connection) -> list[dict[str, Any]]:
    query = select(
        deals.c.id,
        deals.c.name,
        organizations.c.name.label("organization_name"),
        deals.c.stage,
    ).select_from(deals.join(organizations))
    return [dict(row._mapping) for row in conn.execute(query)]

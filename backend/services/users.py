"""Who added and last changed a record: the stamps a save writes, and the names a query reads.

A record's `created_by` and `updated_by` hold user ids. Queries join `users` twice, once
for each, and answer `{id, name}` or None; the name is the display name or, failing that,
the email. Records from the sample data have no user.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import Select, Table, func

from backend import clock
from backend.db import users

created_user = users.alias("created_user")
updated_user = users.alias("updated_user")


def _shown_name(user: Any) -> Any:
    return func.coalesce(func.nullif(func.trim(user.c.name), ""), user.c.email)


def with_users(query: Select, table: Table) -> Select:
    """Adds the names of who added and last changed each row of `table` to `query`."""
    return (
        query.add_columns(
            _shown_name(created_user).label("created_by_name"),
            _shown_name(updated_user).label("updated_by_name"),
        )
        .outerjoin(created_user, table.c.created_by == created_user.c.id)
        .outerjoin(updated_user, table.c.updated_by == updated_user.c.id)
    )


def _ref(user_id: str | None, name: str | None) -> dict[str, str] | None:
    if user_id is None:
        return None
    return {"id": user_id, "name": name or ""}


def user_refs(row: Any) -> dict[str, Any]:
    """`created_by` and `updated_by` as `{id, name}` or None, from a row of `with_users`."""
    return {
        "created_by": _ref(row.created_by, row.created_by_name),
        "updated_by": _ref(row.updated_by, row.updated_by_name),
    }


def record_dict(row: Any) -> dict[str, Any]:
    """A row of `with_users` as a dict, with the user ids turned into `{id, name}`."""
    result = dict(row._mapping)
    del result["created_by_name"], result["updated_by_name"]
    return {**result, **user_refs(row)}


def new_stamps(user_id: str, stamp: datetime | None = None) -> dict[str, Any]:
    """The columns a new record gets: created and last changed now, by the user."""
    stamp = stamp or clock.now()
    return {
        "created_at": stamp,
        "updated_at": stamp,
        "created_by": user_id,
        "updated_by": user_id,
    }


def change_stamps(user_id: str) -> dict[str, Any]:
    """The columns a change sets: last changed now, by the user."""
    return {"updated_at": clock.now(), "updated_by": user_id}

"""Activities: reading them with their linked names, and creating, updating and deleting them."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, Select, select, update

from backend import clock
from backend.db import activities, contacts, deals, insert_row, stage_changes
from backend.errors import FieldError, NotFound
from backend.services.users import change_stamps, new_stamps, user_refs, with_users

COMING_UP_DAYS = 14


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """How a follow-up shows: overdue, coming_up (the next 14 days), later, done, or None without one."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=COMING_UP_DAYS):
        return "coming_up"
    return "later"


def activity_query() -> Select:
    """Activities with the names of their contact and deal, and of who added and changed them."""
    query = select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(
            contacts, activities.c.contact_id == contacts.c.id
        ).outerjoin(deals, activities.c.deal_id == deals.c.id)
    )
    return with_users(query, activities)


def activity_item(row: Any, today: date) -> dict[str, Any]:
    return {
        "kind": "activity",
        "at": row.occurred_at,
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "done": bool(row.done),
        "follow_up_state": follow_up_state(row.follow_up_date, bool(row.done), today),
        "contact_id": row.contact_id,
        "contact_name": row.contact_name,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
        **user_refs(row),
    }


def stage_change_query() -> Select:
    return select(stage_changes, deals.c.name.label("deal_name")).select_from(
        stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id)
    )


def stage_change_item(row: Any) -> dict[str, Any]:
    return {
        "kind": "stage_change",
        "at": row.changed_at,
        "id": row.id,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
        "from_stage": row.from_stage,
        "to_stage": row.to_stage,
    }


def newest_first(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Newest first by when it happened; ties broken by id, newest first."""
    return sorted(items, key=lambda item: (item["at"], item["id"]), reverse=True)


# --- Create, read, update, delete ------------------------------------------------------------


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(activity_query().where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity not found")
    return activity_item(row, clock.today())


def _check_links(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        raise FieldError("contact_id", "Choose a contact or a deal")
    if (
        contact_id is not None
        and conn.execute(
            select(contacts.c.id).where(contacts.c.id == contact_id)
        ).first()
        is None
    ):
        raise FieldError("contact_id", "That contact doesn't exist")
    if (
        deal_id is not None
        and conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first()
        is None
    ):
        raise FieldError("deal_id", "That deal doesn't exist")


def create_activity(
    conn: Connection, data: dict[str, Any], user_id: str
) -> dict[str, Any]:
    _check_links(conn, data.get("contact_id"), data.get("deal_id"))
    stamp = clock.now()
    values = {
        "occurred_at": stamp,
        "done": False,
        **data,
        **new_stamps(user_id, stamp),
    }
    activity_id = insert_row(conn, activities, values)
    return get_activity(conn, activity_id)


def update_activity(
    conn: Connection, activity_id: int, changes: dict[str, Any], user_id: str
) -> dict[str, Any]:
    current = conn.execute(
        select(activities).where(activities.c.id == activity_id)
    ).first()
    if current is None:
        raise NotFound("Activity not found")
    merged = {**current._mapping, **changes}
    _check_links(conn, merged["contact_id"], merged["deal_id"])
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, **change_stamps(user_id))
        )
    return get_activity(conn, activity_id)

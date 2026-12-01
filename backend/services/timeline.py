"""Timelines: a contact's activities, or a deal's activities and stage changes, newest first."""

from typing import Any

from sqlalchemy import Connection, select

from backend import clock
from backend.db import activities, contacts, deals, stage_changes
from backend.errors import NotFound
from backend.services.activities import (
    activity_item,
    activity_query,
    newest_first,
    stage_change_item,
    stage_change_query,
)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    if (
        conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
        is None
    ):
        raise NotFound("Contact not found")
    today = clock.today()
    rows = conn.execute(activity_query().where(activities.c.contact_id == contact_id))
    return newest_first([activity_item(row, today) for row in rows])


def deal_timeline(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise NotFound("Deal not found")
    today = clock.today()
    items = [
        activity_item(row, today)
        for row in conn.execute(activity_query().where(activities.c.deal_id == deal_id))
    ]
    items += [
        stage_change_item(row)
        for row in conn.execute(
            stage_change_query().where(stage_changes.c.deal_id == deal_id)
        )
    ]
    return newest_first(items)

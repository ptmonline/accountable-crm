"""Deals: list and get with joined names, expected revenue and the late flag; create, update and move."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, Select, select, update

from backend import clock
from backend.db import contacts, deals, insert_row, organizations
from backend.errors import FieldError, NotFound
from backend.rules import CLOSED_STAGES, USUAL_PROBABILITY, expected_revenue, is_late
from backend.services import positions
from backend.services.stages import apply_stage_change
from backend.services.users import change_stamps, new_stamps, record_dict, with_users


def deal_query() -> Select:
    query = select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("main_contact_name"),
    ).select_from(
        deals.join(
            organizations, deals.c.organization_id == organizations.c.id
        ).outerjoin(contacts, deals.c.main_contact_id == contacts.c.id)
    )
    return with_users(query, deals)


def deal_dict(row: Any, today: date) -> dict[str, Any]:
    result = record_dict(row)
    result["expected_revenue"] = expected_revenue(row.value, row.probability)
    result["is_late"] = is_late(row.stage, row.close_date, today)
    return result


def list_deals(conn: Connection) -> list[dict[str, Any]]:
    today = clock.today()
    rows = conn.execute(
        deal_query().order_by(deals.c.close_date.desc().nulls_last(), deals.c.id)
    )
    return [deal_dict(row, today) for row in rows]


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(deal_query().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal not found")
    return deal_dict(row, clock.today())


def _stored(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal not found")
    return dict(row._mapping)


def _check_organization(conn: Connection, organization_id: int) -> None:
    if (
        conn.execute(
            select(organizations.c.id).where(organizations.c.id == organization_id)
        ).first()
        is None
    ):
        raise FieldError("organization_id", "That organization doesn't exist")


def _contact_organization(conn: Connection, contact_id: int) -> int | None:
    row = conn.execute(
        select(contacts.c.organization_id).where(contacts.c.id == contact_id)
    ).first()
    if row is None:
        raise FieldError("main_contact_id", "That contact doesn't exist")
    return row.organization_id


def _check_main_contact(
    conn: Connection, contact_id: int | None, organization_id: int
) -> None:
    """Decision 6: the main contact must work at the deal's organization."""
    if (
        contact_id is not None
        and _contact_organization(conn, contact_id) != organization_id
    ):
        raise FieldError(
            "main_contact_id", "Choose a contact at the deal's organization"
        )


def create_deal(conn: Connection, data: dict[str, Any], user_id: str) -> dict[str, Any]:
    """A new deal goes to the bottom of its column and writes no stage-change entry.

    A deal created as Won or Lost with no close date closes today, as a move to those stages
    would, so the dashboard counts it.
    """
    _check_organization(conn, data["organization_id"])
    _check_main_contact(conn, data.get("main_contact_id"), data["organization_id"])
    values = dict(data)
    if values.get("probability") is None:
        values["probability"] = USUAL_PROBABILITY[values["stage"]]
    if values["stage"] in CLOSED_STAGES and values.get("close_date") is None:
        values["close_date"] = clock.today()
    values.update(
        position=positions.bottom_position(conn, values["stage"]),
        **new_stamps(user_id),
    )
    new_id = insert_row(conn, deals, values)
    return get_deal(conn, new_id)


def update_deal(
    conn: Connection, deal_id: int, changes: dict[str, Any], user_id: str
) -> dict[str, Any]:
    """Saves the fields that changed, applying the stage rules. A new stage puts the deal at the bottom of its column."""
    current = _stored(conn, deal_id)
    changes = dict(changes)

    organization_id = changes.get("organization_id", current["organization_id"])
    if "organization_id" in changes:
        _check_organization(conn, organization_id)
        # A main contact who doesn't belong to the new organization is cleared.
        if (
            "main_contact_id" not in changes
            and current["main_contact_id"] is not None
            and _contact_organization(conn, current["main_contact_id"])
            != organization_id
        ):
            changes["main_contact_id"] = None
    if "main_contact_id" in changes:
        _check_main_contact(conn, changes["main_contact_id"], organization_id)

    stage_changed = "stage" in changes and changes["stage"] != current["stage"]
    changes = apply_stage_change(conn, current, changes)
    if stage_changed:
        changes["position"] = positions.bottom_position(
            conn, changes["stage"], exclude_id=deal_id
        )

    if changes:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**changes, **change_stamps(user_id))
        )
    return get_deal(conn, deal_id)


def move_deal(
    conn: Connection,
    deal_id: int,
    stage: str,
    before_id: int | None,
    after_id: int | None,
    user_id: str,
) -> dict[str, Any]:
    """A drop on the board: the new stage (with its rules) and a place between two neighbours."""
    current = _stored(conn, deal_id)
    changes = apply_stage_change(conn, current, {"stage": stage})
    if stage == current["stage"]:
        changes = {}
    changes["position"] = positions.position_between(
        conn, stage, before_id, after_id, deal_id
    )
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(**changes, **change_stamps(user_id))
    )
    return get_deal(conn, deal_id)

"""Contacts: list with organization names, one with its deals, create and update."""

from typing import Any

from sqlalchemy import Connection, Select, func, select, update

from backend import clock
from backend.db import contacts, deals, insert_row, organizations
from backend.errors import FieldError, NotFound
from backend.services.users import change_stamps, new_stamps, record_dict, with_users


def contact_query() -> Select:
    query = select(
        contacts, organizations.c.name.label("organization_name")
    ).select_from(
        contacts.outerjoin(
            organizations, contacts.c.organization_id == organizations.c.id
        )
    )
    return with_users(query, contacts)


def contact_dict(row: Any) -> dict[str, Any]:
    return record_dict(row)


def list_contacts(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        contact_query().order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [contact_dict(row) for row in rows]


def get_contact(
    conn: Connection, contact_id: int, with_links: bool = True
) -> dict[str, Any]:
    from backend.services.deals import deal_dict, deal_query

    row = conn.execute(contact_query().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact not found")
    result = contact_dict(row)
    if with_links:
        today = clock.today()
        deal_rows = conn.execute(
            deal_query()
            .where(deals.c.main_contact_id == contact_id)
            .order_by(deals.c.close_date.desc().nulls_last(), deals.c.id)
        )
        result["deals"] = [deal_dict(r, today) for r in deal_rows]
    return result


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    if (
        conn.execute(
            select(organizations.c.id).where(organizations.c.id == organization_id)
        ).first()
        is None
    ):
        raise FieldError("organization_id", "That organization doesn't exist")


def create_contact(
    conn: Connection, data: dict[str, Any], user_id: str
) -> dict[str, Any]:
    _check_organization(conn, data.get("organization_id"))
    new_id = insert_row(conn, contacts, {**data, **new_stamps(user_id)})
    return get_contact(conn, new_id, with_links=False)


def update_contact(
    conn: Connection, contact_id: int, changes: dict[str, Any], user_id: str
) -> dict[str, Any]:
    if (
        conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
        is None
    ):
        raise NotFound("Contact not found")
    if "organization_id" in changes:
        _check_organization(conn, changes["organization_id"])
        # Decision 6: a main contact must work at the deal's organization, so a contact who
        # moves stops being the main contact on deals at any other organization.
        at_other_organization = deals.c.main_contact_id == contact_id
        if changes["organization_id"] is not None:
            at_other_organization &= (
                deals.c.organization_id != changes["organization_id"]
            )
        conn.execute(
            update(deals)
            .where(at_other_organization)
            .values(main_contact_id=None, **change_stamps(user_id))
        )
    if changes:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**changes, **change_stamps(user_id))
        )
    return get_contact(conn, contact_id, with_links=False)

"""Organizations: list with counts, one with its contacts and deals, create and update."""

from typing import Any

from sqlalchemy import Connection, func, select, update

from backend import clock
from backend.db import contacts, deals, insert_row, organizations
from backend.errors import NotFound
from backend.rules import OPEN_STAGES
from backend.services.contacts import contact_dict, contact_query
from backend.services.deals import deal_dict, deal_query
from backend.services.users import change_stamps, new_stamps, record_dict, with_users


def _list_query():
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    is_open_deal = (deals.c.organization_id == organizations.c.id) & deals.c.stage.in_(
        OPEN_STAGES
    )
    open_deal_count = select(func.count()).where(is_open_deal).scalar_subquery()
    open_value = (
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(is_open_deal)
        .scalar_subquery()
    )
    query = select(
        organizations,
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
        open_value.label("open_pipeline_value"),
    )
    return with_users(query, organizations)


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        _list_query().order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [record_dict(row) for row in rows]


def exists(conn: Connection, organization_id: int) -> bool:
    return (
        conn.execute(
            select(organizations.c.id).where(organizations.c.id == organization_id)
        ).first()
        is not None
    )


def get_organization(
    conn: Connection, organization_id: int, with_links: bool = True
) -> dict[str, Any]:
    row = conn.execute(
        _list_query().where(organizations.c.id == organization_id)
    ).first()
    if row is None:
        raise NotFound("Organization not found")
    result = record_dict(row)
    if with_links:
        today = clock.today()
        contact_rows = conn.execute(
            contact_query()
            .where(contacts.c.organization_id == organization_id)
            .order_by(func.lower(contacts.c.name))
        )
        deal_rows = conn.execute(
            deal_query()
            .where(deals.c.organization_id == organization_id)
            .order_by(deals.c.close_date.desc().nulls_last(), deals.c.id)
        )
        result["contacts"] = [contact_dict(r) for r in contact_rows]
        result["deals"] = [deal_dict(r, today) for r in deal_rows]
    return result


def create_organization(
    conn: Connection, data: dict[str, Any], user_id: str
) -> dict[str, Any]:
    new_id = insert_row(conn, organizations, {**data, **new_stamps(user_id)})
    return get_organization(conn, new_id, with_links=False)


def update_organization(
    conn: Connection, organization_id: int, changes: dict[str, Any], user_id: str
) -> dict[str, Any]:
    if not exists(conn, organization_id):
        raise NotFound("Organization not found")
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, **change_stamps(user_id))
        )
    return get_organization(conn, organization_id, with_links=False)

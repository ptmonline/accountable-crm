"""What deleting a record does to the records linked to it.

Nothing cascades in SQL, because an activity linked to both a contact and a deal must
survive when only one of them is deleted. Each delete runs inside the caller's transaction.
A record that a delete changes (a link cleared) is last changed by the user who deleted.
"""

from sqlalchemy import Connection, and_, delete, func, select, update

from backend.db import activities, contacts, deals, organizations, stage_changes
from backend.services.users import change_stamps


def _count(conn: Connection, table, *conditions) -> int:
    return conn.execute(
        select(func.count()).select_from(table).where(*conditions)
    ).scalar_one()


def _deal_ids_of_organization(conn: Connection, organization_id: int) -> list[int]:
    return list(
        conn.execute(
            select(deals.c.id).where(deals.c.organization_id == organization_id)
        ).scalars()
    )


# --- Organizations ---------------------------------------------------------------------------


def organization_impact(conn: Connection, organization_id: int) -> dict[str, int]:
    deal_ids = _deal_ids_of_organization(conn, organization_id)
    on_deals = activities.c.deal_id.in_(deal_ids)
    return {
        "contacts_kept": _count(
            conn, contacts, contacts.c.organization_id == organization_id
        ),
        "deals_deleted": len(deal_ids),
        "activities_deleted": _count(
            conn, activities, on_deals, activities.c.contact_id.is_(None)
        ),
        "activities_kept": _count(
            conn, activities, on_deals, activities.c.contact_id.is_not(None)
        ),
    }


def delete_organization(conn: Connection, organization_id: int, user_id: str) -> None:
    """Contacts stay with no organization. Deals go, with their deal-only activities and stage changes."""
    deal_ids = _deal_ids_of_organization(conn, organization_id)
    _delete_deals(conn, deal_ids, user_id)
    conn.execute(
        update(contacts)
        .where(contacts.c.organization_id == organization_id)
        .values(organization_id=None, **change_stamps(user_id))
    )
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


# --- Contacts --------------------------------------------------------------------------------


def contact_impact(conn: Connection, contact_id: int) -> dict[str, int]:
    on_contact = activities.c.contact_id == contact_id
    return {
        "deals_kept": _count(conn, deals, deals.c.main_contact_id == contact_id),
        "activities_deleted": _count(
            conn, activities, on_contact, activities.c.deal_id.is_(None)
        ),
        "activities_kept": _count(
            conn, activities, on_contact, activities.c.deal_id.is_not(None)
        ),
    }


def delete_contact(conn: Connection, contact_id: int, user_id: str) -> None:
    """Deals stay with no main contact. Contact-only activities go; shared ones stay on the deal."""
    conn.execute(
        update(deals)
        .where(deals.c.main_contact_id == contact_id)
        .values(main_contact_id=None, **change_stamps(user_id))
    )
    conn.execute(
        delete(activities).where(
            and_(activities.c.contact_id == contact_id, activities.c.deal_id.is_(None))
        )
    )
    conn.execute(
        update(activities)
        .where(activities.c.contact_id == contact_id)
        .values(contact_id=None, **change_stamps(user_id))
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


# --- Deals -----------------------------------------------------------------------------------


def deal_impact(conn: Connection, deal_id: int) -> dict[str, int]:
    on_deal = activities.c.deal_id == deal_id
    return {
        "activities_deleted": _count(
            conn, activities, on_deal, activities.c.contact_id.is_(None)
        ),
        "activities_kept": _count(
            conn, activities, on_deal, activities.c.contact_id.is_not(None)
        ),
        "stage_changes_deleted": _count(
            conn, stage_changes, stage_changes.c.deal_id == deal_id
        ),
    }


def delete_deal(conn: Connection, deal_id: int, user_id: str) -> None:
    """Deal-only activities and the stage changes go. Shared activities stay on the contact."""
    _delete_deals(conn, [deal_id], user_id)


def _delete_deals(conn: Connection, deal_ids: list[int], user_id: str) -> None:
    if not deal_ids:
        return
    on_deals = activities.c.deal_id.in_(deal_ids)
    conn.execute(delete(activities).where(on_deals, activities.c.contact_id.is_(None)))
    conn.execute(
        update(activities)
        .where(on_deals)
        .values(deal_id=None, **change_stamps(user_id))
    )
    conn.execute(delete(stage_changes).where(stage_changes.c.deal_id.in_(deal_ids)))
    conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))


# --- Activities ------------------------------------------------------------------------------


def delete_activity(conn: Connection, activity_id: int) -> None:
    conn.execute(delete(activities).where(activities.c.id == activity_id))

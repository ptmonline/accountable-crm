from backend.db import (
    activities,
    contacts,
    deals,
    insert_row,
    organizations,
    stage_changes,
    users,
)
from backend.services import deletes
from backend.tests.factories import (
    STAMP,
    count,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    make_stage_change,
    row,
)

USER = "user-who-deletes"


def _world(conn):
    """Two organizations; the first has 2 contacts, 2 deals and a mix of activities."""
    insert_row(
        conn,
        users,
        {
            "id": USER,
            "name": "Del Eter",
            "email": "d@example.com",
            "last_seen_at": STAMP,
        },
    )
    org = make_org(conn, "Northwind")
    other_org = make_org(conn, "Contoso")
    ada = make_contact(conn, "Ada", organization_id=org)
    bob = make_contact(conn, "Bob", organization_id=org)
    loner = make_contact(conn, "Loner")
    deal_a = make_deal(conn, org, "Deal A", main_contact_id=ada)
    deal_b = make_deal(conn, org, "Deal B", stage="Proposal", main_contact_id=bob)
    other_deal = make_deal(conn, other_org, "Other deal", main_contact_id=ada)
    ids = {
        "org": org,
        "other_org": other_org,
        "ada": ada,
        "bob": bob,
        "loner": loner,
        "deal_a": deal_a,
        "deal_b": deal_b,
        "other_deal": other_deal,
        "a_only": make_activity(conn, deal_id=deal_a),
        "a_only_2": make_activity(conn, deal_id=deal_a),
        "a_and_ada": make_activity(conn, contact_id=ada, deal_id=deal_a),
        "b_only": make_activity(conn, deal_id=deal_b),
        "ada_only": make_activity(conn, contact_id=ada),
        "ada_and_other": make_activity(conn, contact_id=ada, deal_id=other_deal),
        "loner_only": make_activity(conn, contact_id=loner),
        "sc_b": make_stage_change(conn, deal_b, "New", "Proposal", STAMP),
        "sc_other": make_stage_change(conn, other_deal, "New", "Qualified", STAMP),
    }
    return ids


def test_deleting_an_organization(conn):
    w = _world(conn)
    impact = deletes.organization_impact(conn, w["org"])
    assert impact == {
        "contacts_kept": 2,
        "deals_deleted": 2,
        "activities_deleted": 3,
        "activities_kept": 1,
    }

    before = count(conn, activities)
    deletes.delete_organization(conn, w["org"], USER)

    assert row(conn, organizations, w["org"]) is None
    # Contacts are kept with no organization, last changed by the user who deleted it.
    for key in ["ada", "bob"]:
        kept = row(conn, contacts, w[key])
        assert kept.organization_id is None
        assert kept.updated_by == USER and kept.updated_at > STAMP
    assert row(conn, contacts, w["loner"]).updated_by is None
    # Its deals and their deal-only activities are deleted, and the stage changes of those deals.
    assert (
        row(conn, deals, w["deal_a"]) is None and row(conn, deals, w["deal_b"]) is None
    )
    for key in ["a_only", "a_only_2", "b_only"]:
        assert row(conn, activities, w[key]) is None
    assert row(conn, stage_changes, w["sc_b"]) is None
    # An activity also linked to a contact stays on the contact, without the deal.
    shared = row(conn, activities, w["a_and_ada"])
    assert (shared.contact_id, shared.deal_id) == (w["ada"], None)
    assert shared.updated_by == USER
    # The counts match what was deleted. Other records are untouched.
    assert before - count(conn, activities) == impact["activities_deleted"]
    assert row(conn, deals, w["other_deal"]) is not None
    assert row(conn, stage_changes, w["sc_other"]) is not None


def test_deleting_a_contact(conn):
    w = _world(conn)
    impact = deletes.contact_impact(conn, w["ada"])
    assert impact == {"deals_kept": 2, "activities_deleted": 1, "activities_kept": 2}

    before = count(conn, activities)
    deletes.delete_contact(conn, w["ada"], USER)

    assert row(conn, contacts, w["ada"]) is None
    # Deals are kept with no main contact.
    for key in ["deal_a", "other_deal"]:
        kept = row(conn, deals, w[key])
        assert kept.main_contact_id is None and kept.updated_by == USER
    assert row(conn, deals, w["deal_b"]).updated_by is None
    # Contact-only activities are deleted; shared ones stay on the deal.
    assert row(conn, activities, w["ada_only"]) is None
    shared = row(conn, activities, w["a_and_ada"])
    assert (shared.contact_id, shared.deal_id) == (None, w["deal_a"])
    assert shared.updated_by == USER
    assert row(conn, activities, w["ada_and_other"]).deal_id == w["other_deal"]
    assert before - count(conn, activities) == impact["activities_deleted"]
    assert row(conn, activities, w["loner_only"]) is not None


def test_deleting_a_deal(conn):
    w = _world(conn)
    assert deletes.deal_impact(conn, w["deal_b"]) == {
        "activities_deleted": 1,
        "activities_kept": 0,
        "stage_changes_deleted": 1,
    }
    impact = deletes.deal_impact(conn, w["deal_a"])
    assert impact == {
        "activities_deleted": 2,
        "activities_kept": 1,
        "stage_changes_deleted": 0,
    }

    before = count(conn, activities)
    deletes.delete_deal(conn, w["deal_a"], USER)

    assert row(conn, deals, w["deal_a"]) is None
    assert row(conn, activities, w["a_only"]) is None
    shared = row(conn, activities, w["a_and_ada"])
    assert (shared.contact_id, shared.deal_id) == (w["ada"], None)
    assert before - count(conn, activities) == impact["activities_deleted"]

    deletes.delete_deal(conn, w["deal_b"], USER)
    assert row(conn, stage_changes, w["sc_b"]) is None
    assert row(conn, stage_changes, w["sc_other"]) is not None


def test_a_delete_is_one_transaction():
    """If anything fails part way, nothing is deleted."""
    from backend import db

    with db.transaction() as setup:
        w = _world(setup)
    try:
        with db.transaction() as tx:
            deletes.delete_organization(tx, w["org"], USER)
            raise RuntimeError("stop half way")
    except RuntimeError:
        pass
    with db.transaction() as check:
        assert row(check, organizations, w["org"]) is not None
        assert row(check, deals, w["deal_a"]) is not None
        assert row(check, contacts, w["ada"]).organization_id == w["org"]

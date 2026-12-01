from datetime import datetime

from backend.services.timeline import contact_timeline, deal_timeline
from backend.tests.factories import (
    make_activity,
    make_contact,
    make_deal,
    make_org,
    make_stage_change,
)


def _setup(conn):
    org = make_org(conn)
    ada = make_contact(conn, "Ada", organization_id=org)
    deal = make_deal(conn, org, "Deal", stage="Negotiation")
    ids = {
        "ada": ada,
        "deal": deal,
        "old_call": make_activity(
            conn, contact_id=ada, type="call", occurred_at=datetime(2026, 11, 1, 10, 0)
        ),
        "shared": make_activity(
            conn,
            contact_id=ada,
            deal_id=deal,
            type="email",
            occurred_at=datetime(2026, 11, 20, 9, 0),
        ),
        "deal_note": make_activity(
            conn, deal_id=deal, occurred_at=datetime(2026, 11, 10, 9, 0)
        ),
        "move_1": make_stage_change(
            conn, deal, "New", "Proposal", datetime(2026, 11, 5, 12, 0)
        ),
        "move_2": make_stage_change(
            conn, deal, "Proposal", "Negotiation", datetime(2026, 11, 25, 16, 30)
        ),
        # Same time as the shared email: the newer id comes first.
        "same_time": make_activity(
            conn, deal_id=deal, occurred_at=datetime(2026, 11, 20, 9, 0)
        ),
    }
    return ids


def test_deal_timeline_merges_activities_and_stage_changes_newest_first(conn):
    ids = _setup(conn)
    items = deal_timeline(conn, ids["deal"])
    assert [(i["kind"], i["id"]) for i in items] == [
        ("stage_change", ids["move_2"]),
        ("activity", ids["same_time"]),
        ("activity", ids["shared"]),
        ("activity", ids["deal_note"]),
        ("stage_change", ids["move_1"]),
    ]
    move = items[0]
    assert (move["from_stage"], move["to_stage"]) == ("Proposal", "Negotiation")


def test_an_activity_linked_to_both_shows_on_both_with_the_other_record(conn):
    ids = _setup(conn)
    on_contact = next(
        i for i in contact_timeline(conn, ids["ada"]) if i["id"] == ids["shared"]
    )
    on_deal = next(
        i
        for i in deal_timeline(conn, ids["deal"])
        if i["kind"] == "activity" and i["id"] == ids["shared"]
    )
    assert on_contact["deal_name"] == "Deal" and on_deal["contact_name"] == "Ada"


def test_contact_timeline_has_its_activities_and_no_stage_changes(conn):
    ids = _setup(conn)
    items = contact_timeline(conn, ids["ada"])
    assert [i["id"] for i in items] == [ids["shared"], ids["old_call"]]
    assert all(i["kind"] == "activity" for i in items)


def test_follow_up_state(conn):
    from backend.services.activities import follow_up_state
    from backend.tests.conftest import TODAY
    from backend.tests.factories import d

    assert follow_up_state(None, False, TODAY) is None
    assert follow_up_state(d("2026-11-26"), False, TODAY) == "overdue"
    assert follow_up_state(d("2026-11-27"), False, TODAY) == "coming_up"
    assert follow_up_state(d("2026-12-11"), False, TODAY) == "coming_up"
    assert follow_up_state(d("2026-12-12"), False, TODAY) == "later"
    assert follow_up_state(d("2026-11-01"), True, TODAY) == "done"

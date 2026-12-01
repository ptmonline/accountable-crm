from datetime import timedelta
from itertools import pairwise

from sqlalchemy import select, update

from backend import db
from backend.db import contacts, deals, organizations
from backend.rules import STAGES, is_late
from backend.sample_data import build
from backend.seed import load_sample_data
from backend.services.dashboard import dashboard, last_12_months, month_key
from backend.tests.conftest import TODAY


def _rows():
    with db.transaction() as conn:
        return {
            t.name: [dict(r._mapping) for r in conn.execute(select(t))]
            for t in db.ALL_TABLES
        }


def test_the_counts_are_about_right():
    counts = load_sample_data()
    assert 10 <= counts["organizations"] <= 14
    assert 36 <= counts["contacts"] <= 44
    assert 28 <= counts["deals"] <= 32
    assert 75 <= counts["activities"] <= 85
    rows = _rows()
    assert len({o["industry"] for o in rows["organizations"]}) >= 6
    assert all(o["website"] and o["notes"] for o in rows["organizations"])
    assert any(c["organization_id"] is None for c in rows["contacts"])
    assert all(5_000 <= d["value"] <= 250_000 for d in rows["deals"])


def test_every_stage_status_and_activity_type_appears():
    load_sample_data()
    rows = _rows()
    assert {d["stage"] for d in rows["deals"]} == set(STAGES)
    assert {c["status"] for c in rows["contacts"]} == {"lead", "qualified", "customer"}
    assert {a["type"] for a in rows["activities"]} == {"note", "call", "email"}
    both = [a for a in rows["activities"] if a["contact_id"] and a["deal_id"]]
    assert len(both) >= 10


def test_late_deals_follow_ups_and_open_close_dates():
    load_sample_data()
    rows = _rows()
    assert sum(is_late(d["stage"], d["close_date"], TODAY) for d in rows["deals"]) >= 3
    open_deals = [d for d in rows["deals"] if d["stage"] not in ("Won", "Lost")]
    assert all(d["close_date"] <= TODAY + timedelta(days=92) for d in open_deals)
    with db.transaction() as conn:
        follow_ups = dashboard(conn)["follow_ups"]
    assert len(follow_ups["overdue"]) >= 4
    assert len(follow_ups["coming_up"]) >= 4
    assert any(a["done"] for a in rows["activities"] if a["follow_up_date"])


def test_a_won_deal_in_each_of_the_past_12_months():
    load_sample_data()
    won_months = {
        month_key(d["close_date"]) for d in _rows()["deals"] if d["stage"] == "Won"
    }
    assert set(last_12_months(TODAY)) <= won_months
    lost = [d for d in _rows()["deals"] if d["stage"] == "Lost"]
    assert all(d["close_date"] <= TODAY for d in lost)


def test_works_for_any_today():
    """Month ends and the first of the month still give 12 months of wins and no future closes."""
    from datetime import date

    for today in [
        date(2027, 3, 1),
        date(2027, 2, 28),
        date(2026, 12, 31),
        date(2028, 2, 29),
    ]:
        rows = build(today)
        won = [d for d in rows["deals"] if d["stage"] == "Won"]
        assert set(last_12_months(today)) <= {month_key(d["close_date"]) for d in won}
        assert all(
            d["close_date"] <= today
            for d in rows["deals"]
            if d["stage"] in ("Won", "Lost")
        )
        assert all(a["occurred_at"].date() <= today for a in rows["activities"])
        assert all(s["changed_at"].date() <= today for s in rows["stage_changes"])


def test_every_link_points_at_a_real_record():
    load_sample_data()
    rows = _rows()
    ids = {name: {r["id"] for r in items} for name, items in rows.items()}
    contact_org = {c["id"]: c["organization_id"] for c in rows["contacts"]}
    for c in rows["contacts"]:
        assert (
            c["organization_id"] is None or c["organization_id"] in ids["organizations"]
        )
    for d in rows["deals"]:
        assert d["organization_id"] in ids["organizations"]
        assert d["main_contact_id"] in ids["contacts"]
        assert contact_org[d["main_contact_id"]] == d["organization_id"]
    for a in rows["activities"]:
        assert a["contact_id"] or a["deal_id"]
        assert a["contact_id"] is None or a["contact_id"] in ids["contacts"]
        assert a["deal_id"] is None or a["deal_id"] in ids["deals"]
    for s in rows["stage_changes"]:
        assert s["deal_id"] in ids["deals"]


def test_stage_changes_for_every_deal_that_moved_past_new():
    load_sample_data()
    rows = _rows()
    moved = {s["deal_id"] for s in rows["stage_changes"]}
    for d in rows["deals"]:
        if d["stage"] != "New":
            assert d["id"] in moved
            history = sorted(
                (s for s in rows["stage_changes"] if s["deal_id"] == d["id"]),
                key=lambda s: s["changed_at"],
            )
            assert (
                history[0]["from_stage"] == "New"
                and history[-1]["to_stage"] == d["stage"]
            )
            assert all(a["to_stage"] == b["from_stage"] for a, b in pairwise(history))
        else:
            assert d["id"] not in moved


def test_the_data_is_the_same_on_every_run():
    assert build(TODAY) == build(TODAY)
    load_sample_data()
    first = _rows()
    load_sample_data()
    assert _rows() == first


def test_seeding_again_resets_every_change_even_with_another_connection_open():
    load_sample_data()
    original = _rows()
    with db.transaction() as conn:
        conn.execute(update(deals).values(name="Changed"))
        conn.execute(
            update(organizations)
            .where(organizations.c.id == 1)
            .values(name="Changed org")
        )
    other = db.get_engine().connect()  # another connection holds the database open
    try:
        other.execute(select(contacts.c.id)).all()
        load_sample_data()
    finally:
        other.close()
    assert _rows() == original
    assert len(original["activities"]) == len(_rows()["activities"])

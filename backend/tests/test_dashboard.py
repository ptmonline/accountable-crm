from datetime import datetime, timedelta

from backend.services.dashboard import dashboard, last_12_months
from backend.tests.conftest import TODAY
from backend.tests.factories import (
    d,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    make_stage_change,
)


def _known_data(conn):
    org = make_org(conn)
    ada = make_contact(conn, "Ada", organization_id=org)

    def deal(name, stage, value, close=None, **kw):
        return make_deal(
            conn,
            org,
            name,
            stage,
            value=value,
            close_date=d(close) if close else None,
            **kw,
        )

    ids = {
        "won_nov_1": deal("Won Nov 1", "Won", 10_000, "2026-11-05"),
        "won_nov_2": deal("Won Nov 2", "Won", 5_000, "2026-11-20"),
        "won_oct": deal("Won Oct", "Won", 12_000, "2026-10-10"),
        "won_dec_last_year": deal("Won Dec", "Won", 3_000, "2025-12-01"),
        "won_too_old": deal("Won old", "Won", 99_999, "2025-11-30"),
        "lost_jun": deal("Lost Jun", "Lost", 4_000, "2026-06-15"),
        "lost_too_old": deal("Lost old", "Lost", 8_000, "2025-11-01"),
        "new": deal("Open new", "New", 1_000, "2026-12-15"),
        "proposal": deal("Open proposal", "Proposal", 2_001, "2027-01-10"),
        "negotiation": deal("Open negotiation", "Negotiation", 10, "2026-11-01"),
    }

    def follow(when, done=False, **kw):
        return make_activity(
            conn, contact_id=ada, follow_up_date=d(when), done=done, **kw
        )

    ids.update(
        overdue_late=follow("2026-11-20"),
        done=follow("2026-11-26", done=True),
        today=follow("2026-11-27", deal_id=ids["new"]),
        in_14_days=follow("2026-12-11"),
        in_15_days=follow("2026-12-12"),
        overdue_early=follow("2026-11-10"),
    )
    return ids


def test_last_12_months():
    months = last_12_months(TODAY)
    assert months[0] == "2025-12" and months[-1] == "2026-11" and len(months) == 12
    assert last_12_months(d("2026-03-31"))[:3] == ["2025-04", "2025-05", "2025-06"]


def test_headline_figures(conn):
    _known_data(conn)
    body = dashboard(conn)
    assert body["today"] == TODAY
    assert body["headline"] == {
        "revenue_12m": 30_000,
        "revenue_this_month": 15_000,
        "revenue_last_month": 12_000,
        "change_pct": 25,
        "open_value": 3_011,
        "open_count": 3,
        "open_expected": 100 + 1_001 + 8,
        "win_rate_pct": 80,
        "won_12m": 4,
        "lost_12m": 1,
    }


def test_revenue_and_deals_won_for_each_of_the_12_months(conn):
    _known_data(conn)
    body = dashboard(conn)
    revenue = {m["month"]: m["revenue"] for m in body["revenue_by_month"]}
    counts = {m["month"]: m["count"] for m in body["won_count_by_month"]}
    assert list(revenue) == last_12_months(TODAY) == list(counts)
    assert revenue == {
        **{m: 0 for m in revenue},
        "2025-12": 3_000,
        "2026-10": 12_000,
        "2026-11": 15_000,
    }
    assert counts == {
        **{m: 0 for m in counts},
        "2025-12": 1,
        "2026-10": 1,
        "2026-11": 2,
    }


def test_funnel_and_pipeline_by_stage(conn):
    _known_data(conn)
    body = dashboard(conn)
    assert body["funnel"] == [
        {"stage": "New", "count": 1, "value": 1_000},
        {"stage": "Qualified", "count": 0, "value": 0},
        {"stage": "Proposal", "count": 1, "value": 2_001},
        {"stage": "Negotiation", "count": 1, "value": 10},
        {"stage": "Won", "count": 4, "value": 30_000},
    ]
    assert body["pipeline_by_stage"] == [
        {"stage": "New", "count": 1, "value": 1_000, "expected": 100},
        {"stage": "Qualified", "count": 0, "value": 0, "expected": 0},
        {"stage": "Proposal", "count": 1, "value": 2_001, "expected": 1_001},
        {"stage": "Negotiation", "count": 1, "value": 10, "expected": 8},
    ]


def test_follow_ups_overdue_and_coming_up_without_done_ones(conn):
    ids = _known_data(conn)
    follow_ups = dashboard(conn)["follow_ups"]
    assert [i["id"] for i in follow_ups["overdue"]] == [
        ids["overdue_early"],
        ids["overdue_late"],
    ]
    assert [i["id"] for i in follow_ups["coming_up"]] == [
        ids["today"],
        ids["in_14_days"],
    ]
    today_item = follow_ups["coming_up"][0]
    assert today_item["contact_name"] == "Ada" and today_item["deal_name"] == "Open new"
    assert follow_ups["overdue"][0]["follow_up_state"] == "overdue"


def test_recent_activity_is_the_10_newest_in_order(conn):
    org = make_org(conn)
    deal = make_deal(conn, org, "Deal")
    start = datetime(2026, 11, 1, 9, 0)
    activity_ids = [
        make_activity(conn, deal_id=deal, occurred_at=start + timedelta(hours=i))
        for i in range(12)
    ]
    move = make_stage_change(
        conn, deal, "New", "Qualified", start + timedelta(hours=8, minutes=30)
    )
    recent = dashboard(conn)["recent_activity"]
    assert len(recent) == 10
    expected = [("activity", i) for i in reversed(activity_ids[9:])] + [
        ("stage_change", move)
    ]
    expected += [("activity", i) for i in reversed(activity_ids[3:9])]
    assert [(r["kind"], r["id"]) for r in recent] == expected
    assert recent[0]["deal_name"] == "Deal"


def test_no_closed_deals_and_nothing_last_month_give_null(conn):
    org = make_org(conn)
    make_deal(conn, org, "Open", "Proposal", value=500)
    headline = dashboard(conn)["headline"]
    assert headline["win_rate_pct"] is None
    assert headline["change_pct"] is None
    assert headline["revenue_12m"] == 0

    make_deal(conn, org, "Won now", "Won", value=800, close_date=TODAY)
    headline = dashboard(conn)["headline"]
    assert headline["change_pct"] is None  # last month was 0: shown as "Up from US$ 0"
    assert headline["win_rate_pct"] == 100


def test_dashboard_endpoint(client):
    body = client.get("/api/dashboard").json()
    assert body["today"] == TODAY.isoformat()
    assert len(body["revenue_by_month"]) == 12
    assert body["follow_ups"] == {"overdue": [], "coming_up": []}

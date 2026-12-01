from sqlalchemy import select

from backend.db import deals, stage_changes
from backend.services.stages import apply_stage_change
from backend.tests.conftest import TODAY
from backend.tests.factories import count, d, make_deal, make_org, row


def _deal(conn, **values):
    org = make_org(conn)
    deal_id = make_deal(conn, org, **values)
    return row(conn, deals, deal_id)._mapping


def test_stage_change_sets_the_stages_usual_probability(conn):
    deal = _deal(conn, stage="Qualified", probability=33)
    assert apply_stage_change(conn, deal, {"stage": "Proposal"}) == {
        "stage": "Proposal",
        "probability": 50,
    }


def test_stage_and_probability_changed_together_keeps_the_typed_probability(conn):
    deal = _deal(conn, stage="Qualified")
    assert (
        apply_stage_change(conn, deal, {"stage": "Proposal", "probability": 60})[
            "probability"
        ]
        == 60
    )


def test_won_and_lost_set_the_close_date_to_today(conn):
    for stage in ["Won", "Lost"]:
        deal = _deal(conn, stage="Negotiation", close_date=d("2027-01-15"))
        changes = apply_stage_change(conn, deal, {"stage": stage})
        assert changes["close_date"] == TODAY
        assert changes["probability"] == {"Won": 100, "Lost": 0}[stage]


def test_a_typed_close_date_wins_when_closing(conn):
    deal = _deal(conn, stage="Negotiation")
    changes = apply_stage_change(
        conn, deal, {"stage": "Won", "close_date": d("2026-11-20")}
    )
    assert changes["close_date"] == d("2026-11-20")


def test_leaving_won_keeps_the_close_date(conn):
    deal = _deal(conn, stage="Won", close_date=d("2026-10-02"))
    changes = apply_stage_change(conn, deal, {"stage": "Negotiation"})
    assert "close_date" not in changes
    assert changes["probability"] == 75


def test_every_change_writes_one_stage_change_entry(conn):
    deal = _deal(conn, stage="Proposal")
    apply_stage_change(conn, deal, {"stage": "Negotiation"})
    entries = conn.execute(select(stage_changes)).all()
    assert len(entries) == 1
    assert (entries[0].deal_id, entries[0].from_stage, entries[0].to_stage) == (
        deal["id"],
        "Proposal",
        "Negotiation",
    )
    assert entries[0].changed_at.date() == TODAY


def test_saving_without_a_stage_change_writes_none(conn):
    deal = _deal(conn, stage="Proposal")
    assert apply_stage_change(conn, deal, {"name": "Renamed", "value": 5}) == {
        "name": "Renamed",
        "value": 5,
    }
    assert apply_stage_change(conn, deal, {"stage": "Proposal", "value": 5}) == {
        "stage": "Proposal",
        "value": 5,
    }
    assert count(conn, stage_changes) == 0

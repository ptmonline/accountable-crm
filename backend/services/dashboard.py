"""Every dashboard figure, worked out from the database on each request."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, and_, select

from backend import clock
from backend.db import activities, deals, stage_changes
from backend.rules import OPEN_STAGES, total_expected
from backend.services.activities import (
    COMING_UP_DAYS,
    activity_item,
    activity_query,
    newest_first,
    stage_change_item,
    stage_change_query,
)

RECENT_COUNT = 10


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def last_12_months(today: date) -> list[str]:
    """The current calendar month and the 11 before it, oldest first."""
    year, month = today.year, today.month
    keys = []
    for _ in range(12):
        keys.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(keys))


def percent(part: int, whole: int) -> int:
    """part ÷ whole as a whole percent, halves rounded up."""
    return (part * 200 + whole) // (2 * whole)


def dashboard(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    months = last_12_months(today)
    in_window = set(months)

    all_deals = [
        dict(r._mapping)
        for r in conn.execute(
            select(
                deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date
            )
        )
    ]
    closed_12m = [
        d
        for d in all_deals
        if d["stage"] in ("Won", "Lost")
        and d["close_date"]
        and month_key(d["close_date"]) in in_window
    ]
    won_12m = [d for d in closed_12m if d["stage"] == "Won"]
    lost_12m = [d for d in closed_12m if d["stage"] == "Lost"]
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]

    revenue = {m: 0 for m in months}
    won_count = {m: 0 for m in months}
    for d in won_12m:
        revenue[month_key(d["close_date"])] += d["value"]
        won_count[month_key(d["close_date"])] += 1

    this_month, last_month = revenue[months[-1]], revenue[months[-2]]
    closed_count = len(won_12m) + len(lost_12m)
    headline = {
        "revenue_12m": sum(revenue.values()),
        "revenue_this_month": this_month,
        "revenue_last_month": last_month,
        "change_pct": percent(this_month - last_month, last_month)
        if last_month
        else None,
        "open_value": sum(d["value"] for d in open_deals),
        "open_count": len(open_deals),
        "open_expected": total_expected(open_deals),
        "win_rate_pct": percent(len(won_12m), closed_count) if closed_count else None,
        "won_12m": len(won_12m),
        "lost_12m": len(lost_12m),
    }

    def stage_totals(stage: str, items: list[dict[str, Any]]) -> dict[str, Any]:
        in_stage = [d for d in items if d["stage"] == stage]
        return {
            "stage": stage,
            "count": len(in_stage),
            "value": sum(d["value"] for d in in_stage),
            "expected": total_expected(in_stage),
        }

    pipeline_by_stage = [stage_totals(stage, open_deals) for stage in OPEN_STAGES]
    funnel = [
        {k: v for k, v in s.items() if k != "expected"} for s in pipeline_by_stage
    ]
    funnel.append(
        {k: v for k, v in stage_totals("Won", won_12m).items() if k != "expected"}
    )

    return {
        "today": today,
        "headline": headline,
        "revenue_by_month": [{"month": m, "revenue": revenue[m]} for m in months],
        "won_count_by_month": [{"month": m, "count": won_count[m]} for m in months],
        "funnel": funnel,
        "pipeline_by_stage": pipeline_by_stage,
        "follow_ups": follow_ups(conn, today),
        "recent_activity": recent_activity(conn, today),
    }


def follow_ups(conn: Connection, today: date) -> dict[str, list[dict[str, Any]]]:
    """Open follow-ups: overdue (before today) and coming up (today to 14 days on), oldest date first."""
    horizon = today + timedelta(days=COMING_UP_DAYS)
    rows = conn.execute(
        activity_query()
        .where(
            and_(
                activities.c.follow_up_date.is_not(None),
                activities.c.done.is_(False),
                activities.c.follow_up_date <= horizon,
            )
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    items = [activity_item(row, today) for row in rows]
    return {
        "overdue": [i for i in items if i["follow_up_date"] < today],
        "coming_up": [i for i in items if i["follow_up_date"] >= today],
    }


def recent_activity(conn: Connection, today: date) -> list[dict[str, Any]]:
    """The 10 newest activities and stage changes across every record."""
    newest_activities = conn.execute(
        activity_query()
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(RECENT_COUNT)
    )
    newest_moves = conn.execute(
        stage_change_query()
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(RECENT_COUNT)
    )
    items = [activity_item(r, today) for r in newest_activities] + [
        stage_change_item(r) for r in newest_moves
    ]
    return newest_first(items)[:RECENT_COUNT]

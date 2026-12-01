"""The pipeline board: every deal grouped by stage in position order, with totals."""

from typing import Any

from sqlalchemy import Connection

from backend import clock
from backend.db import deals
from backend.rules import OPEN_STAGES, STAGES, total_expected
from backend.services.deals import deal_dict, deal_query


def _totals(items: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "count": len(items),
        "value": sum(d["value"] for d in items),
        "expected": total_expected(items),
    }


def pipeline(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    rows = conn.execute(deal_query().order_by(deals.c.position, deals.c.id))
    all_deals = [deal_dict(row, today) for row in rows]
    columns = []
    for stage in STAGES:
        in_stage = [d for d in all_deals if d["stage"] == stage]
        columns.append({"stage": stage, **_totals(in_stage), "deals": in_stage})
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    return {"today": today, "board": _totals(open_deals), "columns": columns}

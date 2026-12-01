"""Changing a deal's stage, shared by the edit form and the pipeline board.

- The deal takes the new stage's usual probability, unless the same save sets one (decision 5).
- Moving to Won or Lost sets the close date to today, unless the same save sets one.
- Moving out of Won or Lost leaves the close date alone.
- Every change of stage writes one stage-change entry. Saving without one writes none.
"""

from collections.abc import Mapping
from typing import Any

from sqlalchemy import Connection, insert

from backend import clock
from backend.db import stage_changes
from backend.rules import CLOSED_STAGES, USUAL_PROBABILITY


def apply_stage_change(
    conn: Connection, deal: Mapping[str, Any], changes: dict[str, Any]
) -> dict[str, Any]:
    """Returns `changes` with the stage rules applied, and records the move if the stage changed.

    `deal` is the deal as stored. `changes` holds only the fields being saved.
    """
    new_stage = changes.get("stage", deal["stage"])
    if new_stage == deal["stage"]:
        return dict(changes)

    result = dict(changes)
    if "probability" not in changes:
        result["probability"] = USUAL_PROBABILITY[new_stage]
    if new_stage in CLOSED_STAGES and "close_date" not in changes:
        result["close_date"] = clock.today()
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal["id"],
            from_stage=deal["stage"],
            to_stage=new_stage,
            changed_at=clock.now(),
        )
    )
    return result

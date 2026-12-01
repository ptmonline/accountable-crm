"""Card positions on the pipeline board.

Each deal has a fractional `position` within its stage. A dropped card goes halfway
between its neighbours. When that gap gets too small, the column is renumbered first.
"""

from sqlalchemy import Connection, select, update

from backend.db import deals
from backend.errors import FieldError

STEP = 1024.0
MIN_GAP = 0.001


def column_positions(
    conn: Connection, stage: str, exclude_id: int | None = None
) -> list[tuple[int, float]]:
    query = select(deals.c.id, deals.c.position).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    return [
        (row.id, row.position)
        for row in conn.execute(query.order_by(deals.c.position, deals.c.id))
    ]


def bottom_position(
    conn: Connection, stage: str, exclude_id: int | None = None
) -> float:
    """Where a card goes to land at the bottom of a column."""
    column = column_positions(conn, stage, exclude_id)
    return column[-1][1] + STEP if column else STEP


def renumber(conn: Connection, stage: str, exclude_id: int | None = None) -> None:
    """Respaces a column as 1024, 2048, ... keeping its order."""
    for index, (deal_id, _) in enumerate(
        column_positions(conn, stage, exclude_id), start=1
    ):
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(position=index * STEP)
        )


def _neighbour(
    conn: Connection, deal_id: int | None, stage: str, moving_id: int
) -> float | None:
    if deal_id is None:
        return None
    if deal_id == moving_id:
        raise FieldError("before_id", "A card can't be placed next to itself")
    row = conn.execute(
        select(deals.c.stage, deals.c.position).where(deals.c.id == deal_id)
    ).first()
    if row is None or row.stage != stage:
        raise FieldError(None, "The neighbouring card isn't in that column")
    return row.position


def _between(above: float | None, below: float | None) -> float:
    if above is None:
        return STEP if below is None else below - STEP
    if below is None:
        return above + STEP
    return (above + below) / 2


def position_between(
    conn: Connection,
    stage: str,
    before_id: int | None,
    after_id: int | None,
    moving_id: int,
) -> float:
    """The position for a card dropped in `stage` below `before_id` and above `after_id`."""
    above = _neighbour(conn, before_id, stage, moving_id)
    below = _neighbour(conn, after_id, stage, moving_id)
    if above is not None and below is not None and above >= below:
        raise FieldError(None, "The neighbouring cards are in the wrong order")
    if above is None and below is None:
        # No neighbours given: an empty column, or the bottom of one.
        return bottom_position(conn, stage, moving_id)
    if above is not None and below is not None and (below - above) / 2 < MIN_GAP:
        renumber(conn, stage, exclude_id=moving_id)
        above = _neighbour(conn, before_id, stage, moving_id)
        below = _neighbour(conn, after_id, stage, moving_id)
    return _between(above, below)

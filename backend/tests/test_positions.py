from itertools import pairwise

import pytest
from sqlalchemy import update

from backend.db import deals
from backend.errors import FieldError
from backend.services.positions import (
    STEP,
    bottom_position,
    column_positions,
    position_between,
)
from backend.tests.factories import make_deal, make_org


def _column(conn, count, stage="Proposal"):
    org = make_org(conn)
    return [
        make_deal(conn, org, name=f"Deal {i}", stage=stage, position=(i + 1) * STEP)
        for i in range(count)
    ]


def _place(conn, deal_id, stage, position):
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(stage=stage, position=position)
    )


def _order(conn, stage="Proposal"):
    return [deal_id for deal_id, _ in column_positions(conn, stage)]


def test_inserting_at_the_top(conn):
    a, _b, _c = _column(conn, 3)
    moving = _column(conn, 1, stage="New")[0]
    assert (
        position_between(conn, "Proposal", None, a, moving) == STEP - STEP
    )  # top card's position minus 1024


def test_inserting_at_the_bottom(conn):
    _a, _b, c = _column(conn, 3)
    moving = _column(conn, 1, stage="New")[0]
    assert position_between(conn, "Proposal", c, None, moving) == 3 * STEP + STEP


def test_inserting_between_two_cards(conn):
    a, b, _c = _column(conn, 3)
    moving = _column(conn, 1, stage="New")[0]
    assert position_between(conn, "Proposal", a, b, moving) == 1.5 * STEP


def test_inserting_into_an_empty_column(conn):
    moving = _column(conn, 1, stage="New")[0]
    assert position_between(conn, "Won", None, None, moving) == STEP
    assert bottom_position(conn, "Won") == STEP


def test_moving_within_a_column_ignores_the_moving_card(conn):
    a, b, c = _column(conn, 3)
    # Move the top card to between the other two.
    position = position_between(conn, "Proposal", b, c, a)
    _place(conn, a, "Proposal", position)
    assert _order(conn) == [b, a, c]


def test_a_neighbour_from_another_column_is_refused(conn):
    a, _b = _column(conn, 2)
    other = _column(conn, 1, stage="New")[0]
    with pytest.raises(FieldError):
        position_between(conn, "New", a, None, other)


def test_sixty_drops_into_the_same_gap_renumber_and_keep_the_order(conn):
    top, bottom = _column(conn, 2)
    org = make_org(conn, name="Movers")
    expected = [top]
    below = bottom
    # Each new card goes just above the last one dropped, so the gap above `top` keeps halving.
    for i in range(60):
        moving = make_deal(conn, org, name=f"Mover {i}", stage="New", position=STEP)
        position = position_between(conn, "Proposal", top, below, moving)
        _place(conn, moving, "Proposal", position)
        below = moving
        expected.insert(1, moving)
    expected.append(bottom)
    assert _order(conn) == expected
    positions = [p for _, p in column_positions(conn, "Proposal")]
    gaps = [below - above for above, below in pairwise(positions)]
    assert min(gaps) > 0.0001

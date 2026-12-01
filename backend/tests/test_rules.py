from datetime import timedelta

import pytest

from backend.rules import (
    OPEN_STAGES,
    STAGES,
    USUAL_PROBABILITY,
    expected_revenue,
    is_late,
    total_expected,
)
from backend.tests.conftest import TODAY


def test_usual_probabilities_by_stage():
    assert USUAL_PROBABILITY == {
        "New": 10,
        "Qualified": 25,
        "Proposal": 50,
        "Negotiation": 75,
        "Won": 100,
        "Lost": 0,
    }
    assert STAGES == ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]


@pytest.mark.parametrize("stage", OPEN_STAGES)
def test_open_deal_is_late_only_when_its_close_date_has_passed(stage):
    assert is_late(stage, TODAY - timedelta(days=1), TODAY)
    assert not is_late(stage, TODAY, TODAY)
    assert not is_late(stage, TODAY + timedelta(days=1), TODAY)
    assert not is_late(stage, None, TODAY)


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closed_deal_is_never_late(stage):
    assert not is_late(stage, TODAY - timedelta(days=30), TODAY)


def test_expected_revenue_rounds_each_deal_to_whole_dollars():
    assert expected_revenue(48_500, 25) == 12_125
    assert expected_revenue(10, 25) == 3  # 2.5 rounds up
    assert expected_revenue(9, 10) == 1  # 0.9
    assert expected_revenue(14, 10) == 1  # 1.4
    assert expected_revenue(0, 75) == 0
    assert expected_revenue(250_000, 100) == 250_000


def test_total_expected_sums_the_rounded_amounts():
    deals = [
        {"value": 10, "probability": 25},
        {"value": 10, "probability": 25},
        {"value": 9, "probability": 10},
    ]
    assert total_expected(deals) == 3 + 3 + 1  # not round(2.5 + 2.5 + 0.9) == 6
    assert total_expected([]) == 0

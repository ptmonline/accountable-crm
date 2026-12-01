import { render, screen } from "@testing-library/react";
import type { Dashboard } from "../api/types";
import { bandWidths } from "./Funnel";
import { changeText, winRateText } from "./HeroPanel";
import { PipelineByStage } from "./PipelineByStage";
import { shortWhen } from "./RecentActivity";

const headline = (
  extra: Partial<Dashboard["headline"]>,
): Dashboard["headline"] => ({
  revenue_12m: 603500,
  revenue_this_month: 120000,
  revenue_last_month: 95000,
  change_pct: 26,
  open_value: 950000,
  open_count: 13,
  open_expected: 483400,
  win_rate_pct: 71,
  won_12m: 12,
  lost_12m: 5,
  ...extra,
});

test("the change from last month, including when last month was nothing", () => {
  expect(changeText(headline({}), "2026-10")).toEqual({
    arrow: "up",
    text: "26% on October",
  });
  expect(changeText(headline({ change_pct: -12 }), "2026-10")).toEqual({
    arrow: "down",
    text: "12% on October",
  });
  expect(
    changeText(
      headline({ change_pct: null, revenue_last_month: 0 }),
      "2026-10",
    ),
  ).toEqual({ arrow: "up", text: "Up from US$ 0 last month" });
});

test("the win rate, including when nothing closed", () => {
  expect(winRateText(headline({}))).toEqual({
    value: "71%",
    note: "12 won, 5 lost in 12 months",
  });
  expect(
    winRateText(headline({ win_rate_pct: null, won_12m: 0, lost_12m: 0 }))
      .value,
  ).toBe("No closed deals yet");
});

test("funnel bands are sized by value against the largest", () => {
  expect(
    bandWidths([
      { stage: "New", count: 1, value: 50 },
      { stage: "Won", count: 2, value: 200 },
      { stage: "Qualified", count: 0, value: 0 },
    ]),
  ).toEqual([25, 100, 0]);
});

test("pipeline by stage keeps each stage's expected revenue in the legend", () => {
  render(
    <PipelineByStage
      data={[
        { stage: "New", count: 1, value: 1000, expected: 100 },
        { stage: "Proposal", count: 2, value: 4000, expected: 2000 },
      ]}
    />,
  );
  expect(screen.getByText("US$ 100 expected")).toBeInTheDocument();
  expect(screen.getByText("US$ 2,100 expected")).toBeInTheDocument();
  expect(screen.getByText("US$ 5,000")).toBeInTheDocument();
});

test("recent activity times read naturally", () => {
  expect(shortWhen("2026-11-27T10:15:00", "2026-11-27")).toBe("Today, 10:15");
  expect(shortWhen("2026-11-26T16:40:00", "2026-11-27")).toBe(
    "Yesterday, 16:40",
  );
  expect(shortWhen("2026-11-20T09:05:00", "2026-11-27")).toBe(
    "20 Nov 2026, 09:05",
  );
});

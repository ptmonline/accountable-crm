import { screen, within } from "@testing-library/react";
import { cloneElement, isValidElement, type ReactNode } from "react";
import { vi } from "vitest";
import type { Dashboard } from "../api/types";
import {
  aStageChange,
  anActivity,
  failure,
  fakeApi,
  renderApp,
} from "../test/render";

// jsdom has no layout, so give the charts a fixed size to draw into.
vi.mock("recharts", async (importOriginal) => {
  const recharts = await importOriginal<typeof import("recharts")>();
  return {
    ...recharts,
    ResponsiveContainer: ({ children }: { children: ReactNode }) =>
      isValidElement<{ width?: number; height?: number }>(children)
        ? cloneElement(children, { width: 600, height: 240 })
        : children,
  };
});

afterEach(() => vi.unstubAllGlobals());

const months = ["2026-09", "2026-10", "2026-11"];

const dashboard = (extra: Partial<Dashboard> = {}): Dashboard => ({
  today: "2026-11-27",
  headline: {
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
  },
  revenue_by_month: months.map((month, i) => ({
    month,
    revenue: [50000, 95000, 120000][i],
  })),
  won_count_by_month: months.map((month, i) => ({ month, count: i + 1 })),
  funnel: [
    { stage: "New", count: 1, value: 1000 },
    { stage: "Proposal", count: 2, value: 4000 },
    { stage: "Won", count: 3, value: 8000 },
  ],
  pipeline_by_stage: [{ stage: "New", count: 1, value: 1000, expected: 100 }],
  follow_ups: {
    overdue: [
      anActivity({ follow_up_date: "2026-11-20", follow_up_state: "overdue" }),
    ],
    coming_up: [],
  },
  recent_activity: [
    anActivity({ at: "2026-11-27T10:15:00" }),
    anActivity({
      id: 31,
      type: "note",
      description: "Met at the fair",
      deal_id: null,
      deal_name: null,
      at: "2026-11-26T16:40:00",
    }),
    aStageChange({ at: "2026-11-20T09:05:00" }),
  ],
  ...extra,
});

test("the dashboard shows the headline figures, charts and lists", async () => {
  fakeApi({ "/dashboard": dashboard() });
  renderApp("/");
  expect(
    await screen.findByText(/Friday 27 November 2026 · 1 follow-up overdue/),
  ).toBeInTheDocument();
  const hero = screen.getByRole("region", { name: "Revenue won" });
  expect(within(hero).getByText("US$ 603,500")).toBeInTheDocument();
  expect(within(hero).getByText("26% on October")).toBeInTheDocument();
  expect(within(hero).getByText("13 open deals")).toBeInTheDocument();
  expect(within(hero).getByText("71%")).toBeInTheDocument();
  expect(
    within(hero).getByRole("img", { name: /Revenue won by month: Sep/ }),
  ).toBeInTheDocument();

  expect(
    screen.getByRole("img", {
      name: "Deals won by month: Sep 1, Oct 2, Nov 3",
    }),
  ).toBeInTheDocument();
  const funnel = screen.getByRole("region", { name: "Sales funnel" });
  expect(within(funnel).getByText("past 12 months")).toBeInTheDocument();
  expect(within(funnel).getByText("1 deal")).toBeInTheDocument();
  expect(within(funnel).getByText("3 deals")).toBeInTheDocument();

  const recent = screen.getByRole("region", { name: "Recent activity" });
  expect(within(recent).getByText("Today, 10:15")).toBeInTheDocument();
  expect(within(recent).getByText("Yesterday, 16:40")).toBeInTheDocument();
  expect(
    within(recent).getByRole("link", { name: "Ada Lovelace" }),
  ).toHaveAttribute("href", "/contacts/10");
  expect(
    within(recent).getByText("Moved from New to Qualified"),
  ).toBeInTheDocument();
});

test("a quiet dashboard: one open deal, nothing closed, nothing overdue", async () => {
  const data = dashboard({ recent_activity: [] });
  data.headline = {
    ...data.headline,
    open_count: 1,
    win_rate_pct: null,
    won_12m: 0,
    lost_12m: 0,
    change_pct: null,
    revenue_this_month: 0,
    revenue_last_month: 0,
  };
  data.follow_ups = { overdue: [], coming_up: [] };
  data.revenue_by_month = [{ month: "2026-11", revenue: 0 }];
  fakeApi({ "/dashboard": data });
  renderApp("/");
  expect(await screen.findByText(/No follow-ups overdue/)).toBeInTheDocument();
  expect(screen.getByText("1 open deal")).toBeInTheDocument();
  expect(screen.getByText("No closed deals yet")).toBeInTheDocument();
  expect(screen.getByText("Nothing won last month either")).toBeInTheDocument();
  expect(screen.getByText(/No activity yet/)).toBeInTheDocument();
});

test("the dashboard says when it can't load", async () => {
  fakeApi({ "/dashboard": failure(500) });
  renderApp("/");
  expect(
    await screen.findByText(
      "Couldn't load the dashboard. Is the server running?",
    ),
  ).toBeInTheDocument();
});

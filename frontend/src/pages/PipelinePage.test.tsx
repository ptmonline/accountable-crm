import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Deal, Pipeline } from "../api/types";
import { STAGES } from "../lib/stages";
import {
  NEVER,
  aContact,
  aDeal,
  anOrganization,
  failure,
  fakeApi,
  renderApp,
} from "../test/render";

afterEach(() => vi.unstubAllGlobals());

const where = () => screen.getByTestId("location").textContent;

const DEALS: Deal[] = [
  aDeal({ id: 1, name: "Renewal", stage: "Qualified", value: 48500 }),
  aDeal({
    id: 2,
    name: "Pilot",
    stage: "Negotiation",
    value: 2000,
    probability: 75,
    expected_revenue: 1500,
    is_late: true,
    close_date: "2026-10-01",
  }),
  aDeal({ id: 3, name: "Someday", stage: "New", close_date: null }),
  aDeal({
    id: 4,
    name: "Closed big",
    stage: "Won",
    probability: 100,
    close_date: "2026-11-02",
  }),
];

const PIPELINE: Pipeline = {
  today: "2026-11-27",
  board: { count: 3, value: 0, expected: 0 },
  columns: STAGES.map((stage) => ({
    stage,
    count: 0,
    value: 0,
    expected: 0,
    deals: DEALS.filter((d) => d.stage === stage),
  })),
};

const lists = {
  "/organizations": [anOrganization()],
  "/contacts": [aContact()],
  "/deals": DEALS,
};

test("the board shows a column per stage with its cards and totals", async () => {
  fakeApi({ ...lists, "/pipeline": PIPELINE });
  renderApp("/pipeline");
  const qualified = await screen.findByRole("region", {
    name: "Qualified column",
  });
  expect(within(qualified).getByText("Renewal")).toBeInTheDocument();
  expect(within(qualified).getByText("Close 15 Jan 2027")).toBeInTheDocument();
  expect(within(qualified).getByLabelText("1 deals")).toBeInTheDocument();

  const negotiation = screen.getByRole("region", {
    name: "Negotiation column",
  });
  expect(within(negotiation).getByText("Late")).toBeInTheDocument();
  expect(
    within(negotiation).getByText("US$ 1,500 expected"),
  ).toBeInTheDocument();

  const won = screen.getByRole("region", { name: "Won column" });
  expect(within(won).getByText("Closed 2 Nov 2026")).toBeInTheDocument();
  expect(
    within(won).queryByRole("button", { name: /Add deal/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("No close date")).toBeInTheDocument();

  // The summary counts open deals only, and adds up what's on the board.
  const summary = screen.getByLabelText("Open deals");
  expect(summary).toHaveTextContent(/Open deals\s*3/);
  expect(summary).toHaveTextContent(/Total value\s*US\$ 99,000/);
});

test("clicking a card, or pressing Enter on it, opens the deal", async () => {
  fakeApi({
    ...lists,
    "/pipeline": PIPELINE,
    "/deals/1": NEVER,
    "/deals/3": NEVER,
  });
  const user = userEvent.setup();
  const { unmount } = renderApp("/pipeline");
  await user.click(await screen.findByText("Renewal"));
  expect(where()).toBe("/deals/1");
  unmount();

  renderApp("/pipeline");
  const card = (await screen.findByText("Someday")).closest(
    "[aria-roledescription='deal card']",
  ) as HTMLElement;
  card.focus();
  await user.keyboard("{Enter}");
  expect(where()).toBe("/deals/3");
});

test("adding a deal in a column starts it in that stage", async () => {
  fakeApi({
    ...lists,
    "/pipeline": PIPELINE,
    "POST /deals": () => aDeal({ id: 9, name: "Fresh", stage: "Proposal" }),
  });
  const user = userEvent.setup();
  renderApp("/pipeline");
  await user.click(
    await screen.findByRole("button", { name: "Add deal in Proposal" }),
  );
  const panel = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(panel).getByText("It starts in Proposal.")).toBeInTheDocument();
  await user.type(await within(panel).findByLabelText(/Name/), "Fresh");
  await user.selectOptions(
    within(panel).getByLabelText(/Organization/),
    "Northwind Traders",
  );
  await user.type(within(panel).getByLabelText(/Value/), "100");
  await user.click(within(panel).getByRole("button", { name: "Add deal" }));
  expect(
    await screen.findByText("Added Fresh to Proposal."),
  ).toBeInTheDocument();

  await user.click(screen.getAllByRole("button", { name: "Add deal" })[0]);
  const again = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(again).getByText("It starts in New.")).toBeInTheDocument();
  await user.click(
    await within(again).findByRole("button", { name: "Cancel" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("picking a card up with the keyboard and cancelling leaves it where it was", async () => {
  const calls = fakeApi({ ...lists, "/pipeline": PIPELINE });
  const user = userEvent.setup();
  renderApp("/pipeline");
  const card = (await screen.findByText("Renewal")).closest(
    "[aria-roledescription='deal card']",
  ) as HTMLElement;
  card.focus();
  await user.keyboard(" ");
  await user.keyboard("{Escape}");
  expect(
    await within(
      screen.getByRole("region", { name: "Qualified column" }),
    ).findByText("Renewal"),
  ).toBeInTheDocument();
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("the pipeline says when it can't load, and while it loads", async () => {
  fakeApi({ "/pipeline": failure(500) });
  const { unmount } = renderApp("/pipeline");
  expect(
    await screen.findByText(
      "Couldn't load the pipeline. Is the server running?",
    ),
  ).toBeInTheDocument();
  unmount();
  fakeApi({ "/pipeline": NEVER });
  renderApp("/pipeline");
  expect(
    screen.getByRole("heading", { level: 1, name: "Pipeline" }),
  ).toBeInTheDocument();
});

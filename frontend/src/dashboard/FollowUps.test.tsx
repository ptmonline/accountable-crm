import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Activity } from "../api/types";
import { mockApi, renderWithProviders, reply } from "../test/utils";
import { FollowUps } from "./FollowUps";

afterEach(() => vi.unstubAllGlobals());

const TODAY = "2026-11-27";
const item = (id: number, date: string, description: string): Activity => ({
  kind: "activity",
  at: "2026-11-20T09:00:00",
  id,
  type: "call",
  description,
  occurred_at: "2026-11-20T09:00:00",
  follow_up_date: date,
  done: false,
  follow_up_state: date < TODAY ? "overdue" : "coming_up",
  contact_id: 10,
  contact_name: "Ada Lovelace",
  deal_id: id === 2 ? 5 : null,
  deal_name: id === 2 ? "Renewal" : null,
  created_by: null,
  updated_by: null,
});

const data = {
  overdue: [
    item(1, "2026-11-20", "Chase the signed NDA"),
    item(2, "2026-11-24", "Send revised pricing"),
  ],
  coming_up: [
    item(3, TODAY, "Prepare for the negotiation call"),
    item(4, "2026-12-03", "Quarterly check-in"),
  ],
};

test("follow-ups are grouped into Overdue and Coming up", () => {
  mockApi({});
  renderWithProviders(<FollowUps data={data} today={TODAY} />);
  const overdue = screen.getByRole("list", { name: /Overdue/ });
  const comingUp = screen.getByRole("list", { name: /Coming up/ });
  expect(
    within(overdue)
      .getAllByRole("listitem")
      .map((li) => li.querySelector("p")!.textContent),
  ).toEqual(["Chase the signed NDA", "Send revised pricing"]);
  expect(within(overdue).getByText("20 Nov · Overdue")).toBeInTheDocument();
  expect(within(comingUp).getByText("Today")).toBeInTheDocument();
  expect(within(comingUp).getByText("3 Dec")).toBeInTheDocument();
  expect(
    within(overdue).getByRole("link", { name: "Renewal" }),
  ).toHaveAttribute("href", "/deals/5");
});

test("marking one done removes the row and saves it", async () => {
  const calls = mockApi({
    "PATCH /activities/1": (b: object) => ({ ...data.overdue[0], ...b }),
  });
  renderWithProviders(<FollowUps data={data} today={TODAY} />);
  await userEvent.click(
    screen.getByRole("checkbox", { name: "Mark done: Chase the signed NDA" }),
  );
  expect(screen.queryByText("Chase the signed NDA")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /Overdue/ })).toHaveTextContent(
    "1",
  );
  await vi.waitFor(() =>
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
      done: true,
    }),
  );
});

test("a failed save brings the row back", async () => {
  mockApi({
    "PATCH /activities/3": () =>
      reply(500, { errors: [{ field: null, message: "Boom" }] }),
  });
  renderWithProviders(<FollowUps data={data} today={TODAY} />);
  await userEvent.click(
    screen.getByRole("checkbox", {
      name: "Mark done: Prepare for the negotiation call",
    }),
  );
  expect(
    await screen.findByText("Prepare for the negotiation call"),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("Couldn't mark the follow-up done. Try again."),
  ).toBeInTheDocument();
});

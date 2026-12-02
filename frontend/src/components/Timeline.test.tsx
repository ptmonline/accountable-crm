import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { TimelineItem } from "../api/types";
import { renderWithProviders } from "../test/utils";
import { Timeline } from "./Timeline";

const activity = (
  id: number,
  at: string,
  description: string,
  extra: object = {},
): TimelineItem => ({
  kind: "activity",
  at,
  id,
  type: "call",
  description,
  occurred_at: at,
  follow_up_date: null,
  done: false,
  follow_up_state: null,
  contact_id: 10,
  contact_name: "Ada Lovelace",
  deal_id: 5,
  deal_name: "Renewal",
  created_by: null,
  updated_by: null,
  ...extra,
});

const MARIA = { id: "user-maria", name: "Maria Lopez" };

const items: TimelineItem[] = [
  activity(1, "2026-11-01T10:00:00", "Old call"),
  {
    kind: "stage_change",
    at: "2026-11-25T16:30:00",
    id: 3,
    deal_id: 5,
    deal_name: "Renewal",
    from_stage: "Proposal",
    to_stage: "Negotiation",
  },
  activity(2, "2026-11-20T09:00:00", "Sent the quote", {
    type: "email",
    follow_up_date: "2026-11-24",
    follow_up_state: "overdue",
    created_by: MARIA,
    updated_by: MARIA,
  }),
  activity(4, "2026-11-20T09:00:00", "Same time, newer id"),
];

function setup(viewpoint: "contact" | "deal" = "deal") {
  const handlers = {
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onToggleDone: vi.fn(),
  };
  renderWithProviders(
    <Timeline items={items} viewpoint={viewpoint} {...handlers} />,
  );
  return handlers;
}

test("entries are newest first", () => {
  setup();
  const entries = within(
    screen.getByRole("list", { name: "Timeline" }),
  ).getAllByRole("listitem");
  expect(entries.map((e) => e.querySelector("p")!.textContent)).toEqual([
    "Moved from Proposal to Negotiation",
    "Same time, newer id",
    "Sent the quote",
    "Old call",
  ]);
});

test("stage-change entries have no edit or delete; activities do", async () => {
  const handlers = setup();
  const [stageChange] = within(
    screen.getByRole("list", { name: "Timeline" }),
  ).getAllByRole("listitem");
  expect(within(stageChange).queryAllByRole("button")).toEqual([]);
  await userEvent.click(
    screen.getByRole("button", { name: "Edit activity: Old call" }),
  );
  expect(handlers.onEdit).toHaveBeenCalledWith(
    expect.objectContaining({ id: 1 }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Delete activity: Old call" }),
  );
  expect(handlers.onDelete).toHaveBeenCalledWith(
    expect.objectContaining({ id: 1 }),
  );
});

test("a follow-up shows its badge and a Done checkbox", async () => {
  const handlers = setup();
  expect(screen.getByText("24 Nov 2026 · Overdue")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("checkbox", { name: "Done" }));
  expect(handlers.onToggleDone).toHaveBeenCalledWith(
    expect.objectContaining({ id: 2 }),
    true,
  );
});

test("each entry links to the other record", () => {
  setup("contact");
  expect(screen.getAllByRole("link", { name: "Renewal" })[0]).toHaveAttribute(
    "href",
    "/deals/5",
  );
});

test("each activity shows who added it, and stage changes don't", () => {
  setup();
  const [stageChange, newer, quote, old] = within(
    screen.getByRole("list", { name: "Timeline" }),
  ).getAllByRole("listitem");
  expect(stageChange).not.toHaveTextContent("Added by");
  expect(within(quote).getByText("Added by Maria Lopez")).toBeInTheDocument();
  expect(within(newer).getByText("Added by Sample data")).toBeInTheDocument();
  expect(within(old).getByText("Added by Sample data")).toBeInTheDocument();
});

test("an empty timeline says what to do", () => {
  renderWithProviders(
    <Timeline
      items={[]}
      viewpoint="deal"
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleDone={vi.fn()}
    />,
  );
  expect(
    screen.getByText(
      "No activities yet. Log a call, email or note to start the timeline.",
    ),
  ).toBeInTheDocument();
});

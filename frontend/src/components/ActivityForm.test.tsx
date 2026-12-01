import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { CONTACTS, DEAL, mockApi, renderWithProviders } from "../test/utils";
import { ActivityForm } from "./ActivityForm";

afterEach(() => vi.unstubAllGlobals());

const lists = { "/contacts": CONTACTS, "/deals": [DEAL] };

test("the description is required", async () => {
  mockApi(lists);
  const user = userEvent.setup();
  renderWithProviders(
    <ActivityForm contactId={10} onDone={() => {}} onCancel={() => {}} />,
  );
  await user.click(await screen.findByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Enter a description")).toBeInTheDocument();
});

test("an activity needs a contact or a deal", async () => {
  const calls = mockApi(lists);
  const user = userEvent.setup();
  renderWithProviders(
    <ActivityForm contactId={10} onDone={() => {}} onCancel={() => {}} />,
  );
  await user.type(
    await screen.findByLabelText(/What happened/),
    "Called about pricing",
  );
  await user.selectOptions(screen.getByLabelText("Contact"), "No contact");
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  expect(
    await screen.findByText("Choose a contact or a deal"),
  ).toBeInTheDocument();
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});

test("logging from a deal links the deal, suggests its organization's contacts first and sends the follow-up", async () => {
  const calls = mockApi({
    ...lists,
    "POST /activities": (b: object) => ({ id: 1, kind: "activity", ...b }),
  });
  const onDone = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <ActivityForm
      dealId={5}
      organizationId={1}
      onDone={onDone}
      onCancel={() => {}}
    />,
  );
  const contactPicker = await screen.findByLabelText("Contact");
  const groups = within(contactPicker).getAllByRole("group");
  expect(groups[0]).toHaveAttribute("label", "At this deal's organization");
  expect(
    within(groups[0])
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["Ada Lovelace", "Bob Stone"]);
  await user.click(screen.getByLabelText("Email"));
  await user.type(screen.getByLabelText(/What happened/), "Sent the quote");
  await user.type(screen.getByLabelText("Follow-up date"), "2026-12-01");
  await user.selectOptions(contactPicker, "Ada Lovelace");
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  const body = calls.find((c) => c.method === "POST")!.body;
  expect(body).toMatchObject({
    type: "email",
    description: "Sent the quote",
    follow_up_date: "2026-12-01",
    contact_id: 10,
    deal_id: 5,
    done: false,
  });
  expect(body.occurred_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});

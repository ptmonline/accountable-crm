import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
  CONTACTS,
  DEAL,
  ORGS,
  mockApi,
  renderWithProviders,
  reply,
} from "../test/utils";
import { DealForm } from "./DealForm";

afterEach(() => vi.unstubAllGlobals());

const lists = {
  "/organizations": ORGS,
  "/contacts": CONTACTS,
  "/deals": [DEAL],
};

test("required fields show their messages", async () => {
  const calls = mockApi(lists);
  const user = userEvent.setup();
  renderWithProviders(<DealForm onDone={() => {}} onCancel={() => {}} />);
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getByText("Choose an organization")).toBeInTheDocument();
  expect(screen.getByText("Enter a value")).toBeInTheDocument();
  await user.type(screen.getByLabelText(/Value/), "12.5");
  await user.clear(screen.getByLabelText(/Probability/));
  await user.type(screen.getByLabelText(/Probability/), "120");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(
    await screen.findByText("Enter a whole number of dollars, 0 or more"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Enter a probability from 0 to 100"),
  ).toBeInTheDocument();
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("the contact picker lists only the chosen organization's contacts", async () => {
  mockApi(lists);
  const user = userEvent.setup();
  renderWithProviders(<DealForm onDone={() => {}} onCancel={() => {}} />);
  const contactPicker = await screen.findByLabelText("Main contact");
  expect(contactPicker).toBeDisabled();
  await user.selectOptions(
    screen.getByLabelText(/Organization/),
    "Northwind Traders",
  );
  const options = within(contactPicker)
    .getAllByRole("option")
    .map((o) => o.textContent);
  expect(options).toEqual(["No main contact", "Ada Lovelace", "Bob Stone"]);
  await user.selectOptions(contactPicker, "Bob Stone");
  // Changing the organization clears a contact who doesn't work there.
  await user.selectOptions(screen.getByLabelText(/Organization/), "Contoso");
  expect(contactPicker).toHaveValue("");
  expect(
    within(contactPicker)
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["No main contact", "Carl Contoso"]);
});

test("a new deal sends the probability only when it was typed", async () => {
  const calls = mockApi({
    ...lists,
    "POST /deals": (body: object) => ({ ...DEAL, ...body }),
  });
  const onDone = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <DealForm
      stage="Proposal"
      organizationId={1}
      onDone={onDone}
      onCancel={() => {}}
    />,
  );
  await user.type(await screen.findByLabelText(/Name/), "Loyalty programme");
  await user.type(screen.getByLabelText(/Value/), "110000");
  expect(screen.getByLabelText(/Probability/)).toHaveValue("50");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  const post = calls.find((c) => c.method === "POST")!;
  expect(post.body).toEqual({
    name: "Loyalty programme",
    organization_id: 1,
    main_contact_id: null,
    stage: "Proposal",
    value: 110000,
    close_date: null,
  });
});

test("editing sends only what changed, and the probability only when edited", async () => {
  const calls = mockApi({
    ...lists,
    "PATCH /deals/5": (body: object) => ({ ...DEAL, ...body }),
  });
  const onDone = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <DealForm deal={DEAL as never} onDone={onDone} onCancel={() => {}} />,
  );
  await user.selectOptions(
    await screen.findByLabelText(/Stage/),
    "Negotiation",
  );
  expect(screen.getByLabelText(/Probability/)).toHaveValue("75"); // follows the stage until typed
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  const patches = () => calls.filter((c) => c.method === "PATCH");
  expect(patches()[0].body).toEqual({ stage: "Negotiation" });

  await user.clear(screen.getByLabelText(/Probability/));
  await user.type(screen.getByLabelText(/Probability/), "60");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(2));
  expect(patches()[1].body).toEqual({ stage: "Negotiation", probability: 60 });
});

test("the backend's field errors show under the field", async () => {
  mockApi({
    ...lists,
    "POST /deals": () =>
      reply(422, {
        errors: [
          {
            field: "main_contact_id",
            message: "Choose a contact at the deal's organization",
          },
        ],
      }),
  });
  const user = userEvent.setup();
  renderWithProviders(
    <DealForm organizationId={1} onDone={() => {}} onCancel={() => {}} />,
  );
  await user.type(await screen.findByLabelText(/Name/), "X");
  await user.type(screen.getByLabelText(/Value/), "10");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(
    await screen.findByText("Choose a contact at the deal's organization"),
  ).toBeInTheDocument();
});

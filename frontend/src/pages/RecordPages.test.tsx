import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
  aContact,
  aDeal,
  anActivity,
  anOrganization,
  failure,
  fakeApi,
  renderApp,
} from "../test/render";

afterEach(() => vi.unstubAllGlobals());

const where = () => screen.getByTestId("location").textContent;
const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { level: 1, name });

const lists = {
  "/organizations": [anOrganization()],
  "/contacts": [aContact()],
  "/deals": [aDeal()],
};

// --- Organization ----------------------------------------------------------------------------

const orgDetail = (extra = {}) => ({
  ...anOrganization(),
  contacts: [aContact()],
  deals: [aDeal({ is_late: true, close_date: "2026-10-01" })],
  ...extra,
});

test("an organization's page shows its details, contacts and deals", async () => {
  fakeApi({ ...lists, "/organizations/1": orgDetail() });
  renderApp("/organizations/1");
  await heading("Northwind Traders");
  expect(
    screen.getByRole("link", { name: /^northwind\.example/ }),
  ).toHaveAttribute("href", "https://www.northwind.example/");
  expect(screen.getByText("Buys every spring.")).toBeInTheDocument();
  const contacts = screen.getByRole("list", { name: "Contacts" });
  expect(within(contacts).getByText("Ada Lovelace")).toBeInTheDocument();
  const deals = screen.getByRole("list", { name: "Deals" });
  expect(within(deals).getByText("Renewal")).toBeInTheDocument();
  expect(within(deals).getByText("Late")).toBeInTheDocument();
  expect(within(deals).getByText("1 Oct 2026")).toBeInTheDocument();
});

test("an organization with nothing linked says so", async () => {
  fakeApi({
    ...lists,
    "/organizations/1": orgDetail({
      website: null,
      industry: null,
      notes: null,
      contacts: [],
      deals: [],
    }),
  });
  renderApp("/organizations/1");
  await heading("Northwind Traders");
  expect(
    screen.getByText("No contacts at Northwind Traders yet."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("No deals with Northwind Traders yet."),
  ).toBeInTheDocument();
  expect(screen.getByText("No notes yet.")).toBeInTheDocument();
  expect(screen.getAllByText("Not set")).toHaveLength(2);
});

test("a missing organization shows the not-found page, and a failure says so", async () => {
  fakeApi({});
  const { unmount } = renderApp("/organizations/99");
  await heading("This organization doesn't exist");
  unmount();
  fakeApi({ "/organizations/1": failure(500) });
  renderApp("/organizations/1");
  expect(
    await screen.findByText("Couldn't load this organization."),
  ).toBeInTheDocument();
});

test("editing an organization saves it and says so", async () => {
  const calls = fakeApi({
    ...lists,
    "/organizations/1": orgDetail(),
    "PATCH /organizations/1": () => anOrganization({ name: "Northwind Ltd" }),
  });
  const user = userEvent.setup();
  renderApp("/organizations/1");
  await user.click(
    await screen.findByRole("button", { name: "Edit organization" }),
  );
  const panel = await screen.findByRole("dialog", {
    name: "Edit Northwind Traders",
  });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Northwind Ltd");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Northwind Ltd.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
    name: "Northwind Ltd",
  });
});

test("adding a contact and a deal from an organization's page", async () => {
  fakeApi({
    ...lists,
    "/organizations/1": orgDetail(),
    "POST /contacts": () => aContact({ id: 11, name: "Grace Hopper" }),
    "POST /deals": () => aDeal({ id: 6, name: "Expansion" }),
  });
  const user = userEvent.setup();
  renderApp("/organizations/1");
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  let panel = await screen.findByRole("dialog", { name: "Add contact" });
  expect(within(panel).getByText("At Northwind Traders")).toBeInTheDocument();
  await user.type(await within(panel).findByLabelText(/Name/), "Grace Hopper");
  await user.click(within(panel).getByRole("button", { name: "Add contact" }));
  expect(await screen.findByText("Added Grace Hopper.")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Add deal" }));
  panel = await screen.findByRole("dialog", { name: "Add deal" });
  await user.type(await within(panel).findByLabelText(/Name/), "Expansion");
  await user.type(within(panel).getByLabelText(/Value/), "1000");
  await user.click(within(panel).getByRole("button", { name: "Add deal" }));
  expect(await screen.findByText("Added Expansion.")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Add deal" }));
  panel = await screen.findByRole("dialog", { name: "Add deal" });
  await user.click(
    await within(panel).findByRole("button", { name: "Cancel" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("deleting an organization goes back to the list", async () => {
  fakeApi({
    ...lists,
    "/organizations/1": orgDetail(),
    "/organizations/1/delete-impact": { contacts_kept: 1, deals_deleted: 1 },
    "DELETE /organizations/1": null,
  });
  const user = userEvent.setup();
  renderApp("/organizations/1");
  await user.click(
    await screen.findByRole("button", { name: "Delete organization" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText(/Its 1 deal will be deleted/),
  ).toBeInTheDocument();
  await user.click(
    within(dialog).getByRole("button", { name: "Delete organization" }),
  );
  expect(
    await screen.findByText("Deleted Northwind Traders."),
  ).toBeInTheDocument();
  expect(where()).toBe("/organizations");
});

// --- Contact ---------------------------------------------------------------------------------

const contactDetail = (extra = {}) => ({
  ...aContact({ status: "customer" }),
  deals: [
    aDeal(),
    aDeal({ id: 6, name: "Pilot", close_date: null }),
    aDeal({ id: 7, name: "Overdue", is_late: true, close_date: "2026-10-01" }),
  ],
  ...extra,
});

test("a contact's page shows their details, deals and timeline", async () => {
  fakeApi({
    ...lists,
    "/contacts/10": contactDetail(),
    "/contacts/10/timeline": [anActivity()],
  });
  renderApp("/contacts/10");
  await heading("Ada Lovelace");
  expect(screen.getByText("Buyer at Northwind Traders")).toBeInTheDocument();
  expect(screen.getByText("Customer")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "ada@northwind.example" }),
  ).toHaveAttribute("href", "mailto:ada@northwind.example");
  expect(screen.getByText("3 deals as main contact")).toBeInTheDocument();
  const deals = screen.getByRole("list", { name: "Deals" });
  expect(within(deals).getByText("No close date")).toBeInTheDocument();
  expect(within(deals).getByText("Late")).toBeInTheDocument();
  expect(
    await screen.findByText("Talked about the renewal"),
  ).toBeInTheDocument();
});

test("a contact with no organization, details or deals says so", async () => {
  fakeApi({
    ...lists,
    "/contacts/10": contactDetail({
      organization_id: null,
      organization_name: null,
      job_title: null,
      email: null,
      phone: null,
      deals: [],
    }),
    "/contacts/10/timeline": [],
  });
  renderApp("/contacts/10");
  await heading("Ada Lovelace");
  expect(screen.getByText("No organization")).toBeInTheDocument();
  expect(screen.getAllByText("Not set")).toHaveLength(3);
  expect(
    screen.getByText("Ada Lovelace isn't the main contact on any deal."),
  ).toBeInTheDocument();
});

test("a missing contact shows the not-found page, and a failure says so", async () => {
  fakeApi({});
  const { unmount } = renderApp("/contacts/99");
  await heading("This contact doesn't exist");
  unmount();
  fakeApi({ "/contacts/10": failure(500) });
  renderApp("/contacts/10");
  expect(
    await screen.findByText("Couldn't load this contact."),
  ).toBeInTheDocument();
});

test("editing and deleting a contact", async () => {
  fakeApi({
    ...lists,
    "/contacts/10": contactDetail(),
    "/contacts/10/timeline": [],
    "PATCH /contacts/10": () => aContact({ name: "Ada King" }),
    "/contacts/10/delete-impact": {},
    "DELETE /contacts/10": null,
  });
  const user = userEvent.setup();
  renderApp("/contacts/10");
  await user.click(await screen.findByRole("button", { name: "Edit contact" }));
  const panel = await screen.findByRole("dialog", {
    name: "Edit Ada Lovelace",
  });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Ada King");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Ada King.")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Edit contact" }));
  await user.click(
    await within(
      await screen.findByRole("dialog", { name: "Edit Ada Lovelace" }),
    ).findByRole("button", { name: "Cancel" }),
  );

  await user.click(screen.getByRole("button", { name: "Delete contact" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText("Nothing else is linked to it."),
  ).toBeInTheDocument();
  await user.click(
    within(dialog).getByRole("button", { name: "Delete contact" }),
  );
  expect(await screen.findByText("Deleted Ada Lovelace.")).toBeInTheDocument();
  expect(where()).toBe("/contacts");
});

// --- Deal ------------------------------------------------------------------------------------

test("a deal's page shows its figures and links", async () => {
  fakeApi({
    ...lists,
    "/deals/5": aDeal(),
    "/deals/5/timeline": [],
  });
  renderApp("/deals/5");
  await heading("Renewal");
  expect(screen.getByLabelText("Stage")).toHaveValue("Qualified");
  expect(
    screen.getByRole("link", { name: "Northwind Traders" }),
  ).toHaveAttribute("href", "/organizations/1");
  expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
    "href",
    "/contacts/10",
  );
  expect(screen.getByText("US$ 48,500")).toBeInTheDocument();
  expect(screen.getByText("25%")).toBeInTheDocument();
  expect(screen.getByText("US$ 12,125")).toBeInTheDocument();
  expect(screen.getByText("Expected close date")).toBeInTheDocument();
  expect(screen.getByText("15 Jan 2027")).toBeInTheDocument();
});

test("a closed, late deal with no contact or date shows that", async () => {
  fakeApi({
    ...lists,
    "/deals/5": aDeal({
      stage: "Won",
      main_contact_id: null,
      main_contact_name: null,
      close_date: null,
      is_late: true,
    }),
    "/deals/5/timeline": [],
  });
  renderApp("/deals/5");
  await heading("Renewal");
  expect(screen.getByText("No main contact")).toBeInTheDocument();
  expect(screen.getByText("Close date")).toBeInTheDocument();
  expect(screen.getByText("Not set")).toBeInTheDocument();
  expect(screen.getByText("Late")).toBeInTheDocument();
});

test("changing a deal's stage says so, or says it couldn't", async () => {
  let fail = false;
  const calls = fakeApi({
    ...lists,
    "/deals/5": aDeal(),
    "/deals/5/timeline": [],
    "PATCH /deals/5": () =>
      fail ? failure(500) : aDeal({ stage: "Proposal", probability: 50 }),
  });
  const user = userEvent.setup();
  renderApp("/deals/5");
  await heading("Renewal");
  await user.selectOptions(screen.getByLabelText("Stage"), "Proposal");
  expect(
    await screen.findByText("Moved Renewal to Proposal."),
  ).toBeInTheDocument();
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
    stage: "Proposal",
  });
  fail = true;
  await user.selectOptions(screen.getByLabelText("Stage"), "Lost");
  expect(
    await screen.findByText("Couldn't change the stage. Try again."),
  ).toBeInTheDocument();
});

test("editing and deleting a deal", async () => {
  fakeApi({
    ...lists,
    "/deals/5": aDeal(),
    "/deals/5/timeline": [],
    "PATCH /deals/5": () => aDeal({ name: "Big renewal" }),
    "/deals/5/delete-impact": { activities_deleted: 2 },
    "DELETE /deals/5": null,
  });
  const user = userEvent.setup();
  renderApp("/deals/5");
  await user.click(await screen.findByRole("button", { name: "Edit deal" }));
  const panel = await screen.findByRole("dialog", { name: "Edit Renewal" });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Big renewal");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Big renewal.")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Edit deal" }));
  await user.click(
    await within(
      await screen.findByRole("dialog", { name: "Edit Renewal" }),
    ).findByRole("button", { name: "Cancel" }),
  );

  await user.click(screen.getByRole("button", { name: "Delete deal" }));
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText(/2 activities linked only to it/);
  await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deleted Renewal.")).toBeInTheDocument();
  expect(where()).toBe("/deals");
});

test("a missing deal shows the not-found page, and a failure says so", async () => {
  fakeApi({});
  const { unmount } = renderApp("/deals/99");
  await heading("This deal doesn't exist");
  unmount();
  fakeApi({ "/deals/5": failure(500) });
  renderApp("/deals/5");
  expect(
    await screen.findByText("Couldn't load this deal."),
  ).toBeInTheDocument();
});

// --- Who added it ----------------------------------------------------------------------------

const MARIA = { id: "user-maria", name: "Maria Lopez" };
const SAM = { id: "user-sam", name: "Sam Okafor" };
const details = () => screen.getByRole("region", { name: "Details" });

test("a record page says who added it, and not who changed it when nobody did", async () => {
  fakeApi({
    ...lists,
    "/organizations/1": orgDetail({
      created_at: "2026-03-12T10:00:00",
      updated_at: "2026-03-12T10:00:00",
      created_by: MARIA,
      updated_by: MARIA,
    }),
  });
  renderApp("/organizations/1");
  await heading("Northwind Traders");
  expect(within(details()).getByText(/^Added by/)).toHaveTextContent(
    "Added by Maria Lopez, 12 Mar 2026",
  );
  expect(details()).not.toHaveTextContent("Last changed by");
});

test("a record page says who last changed it when someone else did", async () => {
  fakeApi({
    ...lists,
    "/deals/5": aDeal({
      created_at: "2026-03-12T10:00:00",
      updated_at: "2026-03-14T16:20:00",
      created_by: MARIA,
      updated_by: SAM,
    }),
    "/deals/5/timeline": [],
  });
  renderApp("/deals/5");
  await heading("Renewal");
  expect(within(details()).getByText(/^Added by/)).toHaveTextContent(
    "Added by Maria Lopez, 12 Mar 2026",
  );
  expect(within(details()).getByText(/^Last changed by/)).toHaveTextContent(
    "Last changed by Sam Okafor, 14 Mar 2026",
  );
});

test("a record page says who last changed it when they changed it later", async () => {
  fakeApi({
    ...lists,
    "/contacts/10": contactDetail({
      created_at: "2026-03-12T10:00:00",
      updated_at: "2026-03-20T08:00:00",
      created_by: MARIA,
      updated_by: MARIA,
    }),
    "/contacts/10/timeline": [],
  });
  renderApp("/contacts/10");
  await heading("Ada Lovelace");
  expect(within(details()).getByText(/^Last changed by/)).toHaveTextContent(
    "Last changed by Maria Lopez, 20 Mar 2026",
  );
});

test("a sample-data record says it was added by the sample data", async () => {
  fakeApi({
    ...lists,
    "/contacts/10": contactDetail(),
    "/contacts/10/timeline": [],
  });
  renderApp("/contacts/10");
  await heading("Ada Lovelace");
  expect(within(details()).getByText(/^Added by/)).toHaveTextContent(
    "Added by Sample data, 1 Jan 2026",
  );
  expect(details()).not.toHaveTextContent("Last changed by");
});

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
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

const ORGANIZATIONS = [
  anOrganization(),
  anOrganization({
    id: 2,
    name: "Contoso",
    website: "contoso.example",
    industry: "Software",
  }),
  anOrganization({ id: 3, name: "Fabrikam", website: null, industry: null }),
];

const CONTACTS = [
  aContact(),
  aContact({ id: 11, name: "Bob Stone", status: "customer" }),
  aContact({ id: 12, name: "Carl Quinn", status: "qualified" }),
];

const DEALS = [
  aDeal(),
  aDeal({ id: 6, name: "Pilot", is_late: true, close_date: "2026-10-01" }),
  aDeal({ id: 7, name: "Someday", close_date: null }),
];

const lists = {
  "/organizations": ORGANIZATIONS,
  "/contacts": CONTACTS,
  "/deals": DEALS,
};

async function chooseAction(
  user: ReturnType<typeof userEvent.setup>,
  row: string,
  action: string,
) {
  await user.click(
    await screen.findByRole("button", { name: `Actions for ${row}` }),
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

// --- Organizations ---------------------------------------------------------------------------

test("the organizations list shows each company and opens one on click", async () => {
  fakeApi({ ...lists, "/organizations/2": NEVER });
  const user = userEvent.setup();
  renderApp("/organizations");
  expect(await screen.findByText("Northwind Traders")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "contoso.example" })).toHaveAttribute(
    "href",
    "https://contoso.example",
  );
  expect(screen.getByText("3 organizations")).toBeInTheDocument();
  await user.click(screen.getByText("Software"));
  expect(where()).toBe("/organizations/2");
});

test("adding, editing and deleting an organization from the list", async () => {
  fakeApi({
    ...lists,
    "POST /organizations": () => anOrganization({ id: 4, name: "Initech" }),
    "PATCH /organizations/2": () =>
      anOrganization({ id: 2, name: "Contoso Ltd" }),
    "/organizations/3/delete-impact": {},
    "DELETE /organizations/3": null,
  });
  const user = userEvent.setup();
  renderApp("/organizations");
  await user.click(
    await screen.findByRole("button", { name: "Add organization" }),
  );
  let panel = await screen.findByRole("dialog", { name: "Add organization" });
  await user.type(await within(panel).findByLabelText(/Name/), "Initech");
  await user.click(
    within(panel).getByRole("button", { name: "Add organization" }),
  );
  expect(await screen.findByText("Added Initech.")).toBeInTheDocument();

  await chooseAction(user, "Contoso", "Edit");
  panel = await screen.findByRole("dialog", { name: "Edit Contoso" });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Contoso Ltd");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Contoso Ltd.")).toBeInTheDocument();

  await chooseAction(user, "Fabrikam", "Delete");
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText("Nothing else is linked to it.");
  await user.click(
    within(dialog).getByRole("button", { name: "Delete organization" }),
  );
  expect(await screen.findByText("Deleted Fabrikam.")).toBeInTheDocument();
  expect(where()).toBe("/organizations");
});

test("the organizations list says when it can't load", async () => {
  fakeApi({ "/organizations": failure(500) });
  renderApp("/organizations");
  expect(
    await screen.findByText(
      "Couldn't load the organizations. Is the server running?",
    ),
  ).toBeInTheDocument();
});

// --- Contacts --------------------------------------------------------------------------------

test("the status chips filter the contacts and count each status", async () => {
  fakeApi(lists);
  const user = userEvent.setup();
  renderApp("/contacts");
  await screen.findByText("Ada Lovelace");
  const chips = screen.getByRole("group", { name: "Filter by status" });
  expect(within(chips).getByRole("button", { name: /All/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await user.click(within(chips).getByRole("button", { name: /Customer/ }));
  expect(where()).toBe("/contacts?status=customer");
  expect(screen.getByText("Bob Stone")).toBeInTheDocument();
  expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
  await user.click(within(chips).getByRole("button", { name: /All/ }));
  expect(where()).toBe("/contacts");
  expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
});

test("an empty status filter says which status has no contacts", async () => {
  fakeApi({ ...lists, "/contacts": [aContact()] });
  renderApp("/contacts?status=customer");
  expect(
    await screen.findByText("No contacts with the customer status."),
  ).toBeInTheDocument();
});

test("a contact added under a filter starts with that status", async () => {
  const calls = fakeApi({
    ...lists,
    "POST /contacts": () => aContact({ id: 13, name: "Dee Ray" }),
  });
  const user = userEvent.setup();
  renderApp("/contacts?status=qualified");
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  const panel = await screen.findByRole("dialog", { name: "Add contact" });
  await user.type(await within(panel).findByLabelText(/Name/), "Dee Ray");
  await user.click(within(panel).getByRole("button", { name: "Add contact" }));
  expect(await screen.findByText("Added Dee Ray.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
    name: "Dee Ray",
    status: "qualified",
  });
});

test("editing and deleting a contact from the list, and opening one", async () => {
  fakeApi({
    ...lists,
    "PATCH /contacts/11": () => aContact({ id: 11, name: "Bob Stoner" }),
    "/contacts/12/delete-impact": { deals_kept: 1 },
    "DELETE /contacts/12": failure(500),
    "/contacts/10": NEVER,
  });
  const user = userEvent.setup();
  renderApp("/contacts");
  await chooseAction(user, "Bob Stone", "Edit");
  const panel = await screen.findByRole("dialog", { name: "Edit Bob Stone" });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Bob Stoner");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Bob Stoner.")).toBeInTheDocument();

  await chooseAction(user, "Carl Quinn", "Delete");
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText(/1 deal will be kept/);
  await user.click(
    within(dialog).getByRole("button", { name: "Delete contact" }),
  );
  expect(
    await screen.findByText("Couldn't delete the contact. Try again."),
  ).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("link", { name: "Ada Lovelace" }));
  expect(where()).toBe("/contacts/10");
});

test("the contacts list says when it can't load", async () => {
  fakeApi({ "/contacts": failure(500) });
  renderApp("/contacts");
  expect(
    await screen.findByText(
      "Couldn't load the contacts. Is the server running?",
    ),
  ).toBeInTheDocument();
});

// --- Deals -----------------------------------------------------------------------------------

test("the deals list shows figures, late close dates, and opens a deal", async () => {
  fakeApi({ ...lists, "/deals/7": NEVER });
  const user = userEvent.setup();
  renderApp("/deals");
  const row = (await screen.findByText("Pilot")).closest("tr")!;
  expect(within(row).getByText("Late")).toBeInTheDocument();
  expect(within(row).getByText("1 Oct 2026")).toBeInTheDocument();
  expect(within(row).getByText("25%")).toBeInTheDocument();
  await user.type(
    screen.getByRole("searchbox", { name: "Search deals" }),
    "late",
  );
  expect(screen.queryByText("Renewal")).not.toBeInTheDocument();
  await user.clear(screen.getByRole("searchbox", { name: "Search deals" }));
  await user.click(screen.getByText("Someday"));
  expect(where()).toBe("/deals/7");
});

test("adding, editing and deleting a deal from the list", async () => {
  fakeApi({
    ...lists,
    "POST /deals": () => aDeal({ id: 8, name: "Upsell" }),
    "PATCH /deals/6": () => aDeal({ id: 6, name: "Pilot two" }),
    "/deals/7/delete-impact": { activities_kept: 1, stage_changes_deleted: 2 },
    "DELETE /deals/7": null,
  });
  const user = userEvent.setup();
  renderApp("/deals");
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  let panel = await screen.findByRole("dialog", { name: "Add deal" });
  await user.type(await within(panel).findByLabelText(/Name/), "Upsell");
  await user.selectOptions(
    within(panel).getByLabelText(/Organization/),
    "Northwind Traders",
  );
  await user.type(within(panel).getByLabelText(/Value/), "500");
  await user.click(within(panel).getByRole("button", { name: "Add deal" }));
  expect(await screen.findByText("Added Upsell.")).toBeInTheDocument();

  await chooseAction(user, "Pilot", "Edit");
  panel = await screen.findByRole("dialog", { name: "Edit Pilot" });
  const name = await within(panel).findByLabelText(/Name/);
  await user.clear(name);
  await user.type(name, "Pilot two");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Saved Pilot two.")).toBeInTheDocument();

  await chooseAction(user, "Someday", "Delete");
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText(/2 stage changes will be deleted/);
  await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deleted Someday.")).toBeInTheDocument();
});

test("the deals list says when it can't load", async () => {
  fakeApi({ "/deals": failure(500) });
  renderApp("/deals");
  expect(
    await screen.findByText("Couldn't load the deals. Is the server running?"),
  ).toBeInTheDocument();
});

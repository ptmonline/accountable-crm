import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { CONTACTS, ORGS, mockApi, renderWithProviders } from "../test/utils";
import { ContactForm } from "./ContactForm";

afterEach(() => vi.unstubAllGlobals());

test("the name is required and the email is checked", async () => {
  const calls = mockApi({ "/organizations": ORGS });
  const user = userEvent.setup();
  renderWithProviders(<ContactForm onDone={() => {}} onCancel={() => {}} />);
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  await user.type(screen.getByLabelText(/Name/), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@nowhere");
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  expect(
    await screen.findByText("Enter a valid email address"),
  ).toBeInTheDocument();
  expect(screen.queryByText("Enter a name")).not.toBeInTheDocument();
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});

test("a new contact is a lead unless another status is chosen", async () => {
  const calls = mockApi({
    "/organizations": ORGS,
    "POST /contacts": (b: object) => ({ ...CONTACTS[0], ...b }),
  });
  const onDone = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <ContactForm organizationId={1} onDone={onDone} onCancel={() => {}} />,
  );
  await user.type(await screen.findByLabelText(/Name/), "Grace Hopper");
  await user.type(screen.getByLabelText("Email"), "grace@navy.example");
  expect(screen.getByLabelText(/Status/)).toHaveValue("lead");
  await user.selectOptions(screen.getByLabelText(/Status/), "Customer");
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toEqual({
    name: "Grace Hopper",
    email: "grace@navy.example",
    phone: null,
    job_title: null,
    organization_id: 1,
    status: "customer",
  });
});

test("moving a contact to another organization warns that they leave its deals", async () => {
  mockApi({ "/organizations": ORGS });
  const user = userEvent.setup();
  const contact = { ...CONTACTS[0], organization_id: 1 };
  renderWithProviders(
    <ContactForm contact={contact} onDone={() => {}} onCancel={() => {}} />,
  );
  const hint =
    "They'll stop being the main contact on deals at other organizations.";
  const org = await screen.findByLabelText("Organization");
  expect(screen.queryByText(hint)).not.toBeInTheDocument();
  await user.selectOptions(org, "Contoso");
  expect(screen.getByText(hint)).toBeInTheDocument();
});

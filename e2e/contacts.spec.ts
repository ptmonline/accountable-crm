import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

async function addContact(
  page: import("@playwright/test").Page,
  name: string,
  status: string,
  org: string,
) {
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel(/Name/).fill(name);
  await panel.getByLabel(/Status/).selectOption({ label: status });
  await panel.getByLabel("Organization").selectOption({ label: org });
  await panel.getByLabel("Job title").fill("Buyer");
  await panel
    .getByLabel("Email")
    .fill(`${name.split(" ")[0].toLowerCase()}@example.com`);
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(panel).toBeHidden();
}

test("add a lead and a customer, filter by status, search, sort, edit and delete", async ({
  page,
}) => {
  await page.goto("/contacts");
  const chip = (label: string) =>
    page
      .getByRole("group", { name: "Filter by status" })
      .getByRole("button", { name: new RegExp(`^${label}`) });
  await expect(chip("All")).toContainText("40");
  const leadsBefore = Number(
    (await chip("Lead").locator("span").textContent()) ?? 0,
  );
  const customersBefore = Number(
    (await chip("Customer").locator("span").textContent()) ?? 0,
  );

  // The email is checked before saving
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel(/Name/).fill("Typo Person");
  await panel.getByLabel("Email").fill("typo@");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(panel.getByText("Enter a valid email address")).toBeVisible();
  await panel.getByRole("button", { name: "Cancel" }).click();

  await addContact(page, "Laura Lead", "Lead", "Atlas Freight");
  await addContact(page, "Cora Customer", "Customer", "Lumen Software");
  await expect(chip("All")).toContainText("42");
  await expect(chip("Lead")).toContainText(String(leadsBefore + 1));
  await expect(chip("Customer")).toContainText(String(customersBefore + 1));

  // The status filter and the search work together
  await chip("Customer").click();
  await expect(page.getByText(`${customersBefore + 1} contacts`)).toBeVisible();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("lumen");
  await expect(page.locator("tbody tr")).toHaveCount(2); // Maya Goldberg and Cora Customer
  await chip("Lead").click();
  await expect(page.locator("tbody tr")).toHaveCount(1); // Julia Rossi
  await page.getByRole("searchbox").fill("");
  await chip("All").click();

  // Sort by name
  await page.getByRole("button", { name: "Name" }).click();
  await expect(page.locator("tbody tr td:first-child").first()).toHaveText(
    "Amira Haddad",
  );

  // Edit: Laura becomes qualified
  await page.getByRole("button", { name: "Actions for Laura Lead" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Laura Lead" });
  await edit.getByLabel(/Status/).selectOption({ label: "Qualified" });
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.locator("tr", { hasText: "Laura Lead" })).toContainText(
    "Qualified",
  );
  await expect(page.locator("tr", { hasText: "Cora Customer" })).toContainText(
    "Customer",
  );

  // Delete asks first
  await page.getByRole("button", { name: "Actions for Cora Customer" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Cora Customer?",
  });
  await expect(
    confirm.getByText("Nothing else is linked to it."),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(page.getByText("41 contacts")).toBeVisible();
  await expect(page.getByText("Cora Customer")).toHaveCount(0);
});

test("deleting a contact says what happens to their deals and activities", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page
    .getByRole("button", { name: "Actions for Grace Holloway" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Grace Holloway?",
  });
  await expect(
    confirm.getByText("Their 1 deal will be kept with no main contact."),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel" }).click();
});

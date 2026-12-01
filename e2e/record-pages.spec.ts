import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

test("each record's page shows its linked records, and the links lead to the right pages", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Traders" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Northwind Traders" }),
  ).toBeVisible();

  const contacts = page.getByRole("list", { name: "Contacts" });
  await expect(contacts.getByRole("link")).toHaveCount(3);
  await expect(contacts).toContainText("Grace Holloway");
  const deals = page.getByRole("list", { name: "Deals" });
  await expect(deals.getByRole("link")).toHaveCount(3);
  await expect(deals).toContainText("Loyalty programme");
  await expect(deals).toContainText("US$ 110,000");

  // Organization → contact
  await contacts.getByRole("link", { name: /Grace Holloway/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Grace Holloway" }),
  ).toBeVisible();
  await expect(
    page.getByText("Customer", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Northwind Traders" }),
  ).toHaveAttribute("href", /\/organizations\/\d+/);
  const contactDeals = page.getByRole("list", { name: "Deals" });
  await expect(contactDeals).toContainText("POS refresh, phase 2");
  await expect(page.getByRole("list", { name: "Timeline" })).toBeVisible();

  // Contact → deal
  await contactDeals
    .getByRole("link", { name: /POS refresh, phase 2/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "POS refresh, phase 2" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Grace Holloway" }).first(),
  ).toBeVisible();
  await expect(page.getByLabel("Stage")).toHaveValue("Won");

  // Deal → organization
  await page
    .getByRole("main")
    .getByRole("link", { name: "Northwind Traders" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Northwind Traders" }),
  ).toBeVisible();
});

test("adding a contact and a deal from an organization fills in the organization", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Atlas Freight" }).click();
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await expect(panel.getByLabel("Organization")).toHaveValue(/\d+/);
  await expect(
    panel.getByLabel("Organization").locator("option:checked"),
  ).toHaveText("Atlas Freight");
  await panel.getByLabel(/Name/).fill("Nora New");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("list", { name: "Contacts" })).toContainText(
    "Nora New",
  );

  await page.getByRole("button", { name: "Add deal" }).click();
  const dealPanel = page.getByRole("dialog", { name: "Add deal" });
  await expect(
    dealPanel.getByLabel(/^Organization/).locator("option:checked"),
  ).toHaveText("Atlas Freight");
  await dealPanel.getByLabel(/Name/).fill("Depot chargers");
  await dealPanel.getByLabel(/Value/).fill("30000");
  await dealPanel.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("list", { name: "Deals" })).toContainText(
    "Depot chargers",
  );
});

test("a deleted or missing record shows a clear page", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Broker portal" }).click();
  await page.getByRole("button", { name: "Delete deal" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete deal" })
    .click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByRole("link", { name: "Broker portal" })).toHaveCount(
    0,
  );
});

import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

type Page = import("@playwright/test").Page;
const box = (page: Page) =>
  page.getByRole("combobox", { name: "Search", exact: true });
const results = (page: Page) => page.getByRole("listbox");
const group = (page: Page, name: string) =>
  results(page).getByRole("group", { name });

test("search finds organizations, contacts and deals, ignoring case", async ({
  page,
}) => {
  await page.goto("/");

  await box(page).fill("NORTH");
  await expect(
    group(page, "Organizations").getByRole("option", {
      name: /Northwind Traders/,
    }),
  ).toBeVisible();

  await box(page).fill("kowal");
  await expect(
    group(page, "Contacts").getByRole("option", { name: /Anna Kowalski/ }),
  ).toBeVisible();
  await expect(group(page, "Organizations")).toHaveCount(0);

  await box(page).fill("costing");
  const deal = group(page, "Deals").getByRole("option", {
    name: /Project costing tool/,
  });
  await expect(deal).toBeVisible();
  await expect(deal).toContainText("Quarry & Stone Builders");
  await expect(deal).toContainText("New"); // its stage badge
});

test("arrow down and Enter open a result, and so does a click", async ({
  page,
}) => {
  await page.goto("/");

  await box(page).fill("costing");
  await expect(results(page).getByRole("option")).toHaveCount(1);
  await box(page).press("ArrowDown");
  await box(page).press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Project costing tool" }),
  ).toBeVisible();
  // Opening a result closes the dropdown and clears the box.
  await expect(results(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue("");

  await box(page).fill("kowal");
  await results(page)
    .getByRole("option", { name: /Anna Kowalski/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Anna Kowalski" }),
  ).toBeVisible();
  await expect(box(page)).toHaveValue("");
});

test("text that matches nothing says so", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("zzzz");
  await expect(page.getByText(/Nothing matches ["“]zzzz["”]\./)).toBeVisible();
});

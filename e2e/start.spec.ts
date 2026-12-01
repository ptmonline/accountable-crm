import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

test("the app opens on the dashboard with sample data on every screen", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /^Good (morning|afternoon|evening)$/,
    }),
  ).toBeVisible();
  await expect(page.getByText("Friday 27 November 2026 ·")).toBeVisible();
  await expect(page.getByTestId("revenue-12m")).toHaveText(/US\$ [1-9]/);
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Recent activity" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByText("12 organizations")).toBeVisible();
  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("40 contacts")).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Deals" })
    .click();
  await expect(page.getByText("30 deals")).toBeVisible();
  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("deal-card")).toHaveCount(30);
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByTestId("revenue-12m")).toBeVisible();
});

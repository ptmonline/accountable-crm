import { test, expect } from "./fixtures";
import { SECOND_TESTER, reseed } from "./helpers";

test.beforeAll(() => reseed());

type Page = import("@playwright/test").Page;
const entries = (page: Page) =>
  page.getByRole("list", { name: "Timeline" }).getByRole("listitem");
const details = (page: Page) => page.getByRole("region", { name: "Details" });

test("the page names who added an organization and who last changed it", async ({
  page,
  openAs,
}) => {
  // Test User adds it
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByLabel(/Name/).fill("Whoadded Supplies");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("link", { name: "Whoadded Supplies" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Whoadded Supplies" }),
  ).toBeVisible();
  const main = details(page);
  await expect(main.getByText(/Added by Test User/)).toBeVisible();
  // Nobody has changed it since, so there's no "Last changed" line.
  await expect(main.getByText(/Last changed by/)).toHaveCount(0);

  // Second Tester edits it, in a browser of their own
  const second = await openAs(SECOND_TESTER);
  await second.goto("/organizations");
  await second
    .getByRole("button", { name: "Actions for Whoadded Supplies" })
    .click();
  await second.getByRole("menuitem", { name: "Edit" }).click();
  const edit = second.getByRole("dialog", { name: "Edit Whoadded Supplies" });
  await edit.getByLabel("Industry").fill("Wholesale");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await expect(main.getByText(/Added by Test User/)).toBeVisible();
  await expect(main.getByText(/Last changed by Second Tester/)).toBeVisible();
});

test("an activity logged by Test User says so on the timeline", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Anna Kowalski" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel("Call").check();
  await panel.getByLabel(/What happened/).fill("Noted who logged this");
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  const entry = entries(page).filter({ hasText: "Noted who logged this" });
  await expect(entry).toContainText("Added by Test User");
});

test("sample data shows 'Added by Sample data'", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Traders" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Northwind Traders" }),
  ).toBeVisible();
  await expect(details(page).getByText(/Added by Sample data/)).toBeVisible();

  await page.goto("/contacts");
  await page.getByRole("link", { name: "Anna Kowalski" }).click();
  await expect(details(page).getByText(/Added by Sample data/)).toBeVisible();
  await expect(
    entries(page).filter({ hasNotText: "Noted who logged this" }).first(),
  ).toContainText("Added by Sample data");
});

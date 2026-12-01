import { test, expect, expectNoContrastFailures } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

const PAGES = [
  ["dashboard", "/"],
  ["organizations", "/organizations"],
  ["organization", "/organizations/1"],
  ["contacts", "/contacts"],
  ["contact", "/contacts/1"],
  ["deals", "/deals"],
  ["deal", "/deals/28"],
  ["pipeline", "/pipeline"],
] as const;

for (const [name, path] of PAGES) {
  test(`axe finds no contrast failures on the ${name} page`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expectNoContrastFailures(page);
  });
}

test("axe finds no contrast failures in the forms and the delete dialog", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();
  await expect(page.getByText("Enter a name")).toBeVisible();
  await expectNoContrastFailures(page);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Actions for Records migration" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(
    page.getByRole("alertdialog").getByText("This can't be undone."),
  ).toBeVisible();
  await expectNoContrastFailures(page);
});

test("the dashboard has the line chart, the bar chart and the pipeline visuals", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".recharts-area-curve")).toHaveCount(1);
  await expect(page.locator(".recharts-area-dots circle")).toHaveCount(12);
  await expect(page.locator(".recharts-bar-rectangle")).toHaveCount(12);
  await expect(
    page.getByRole("heading", { name: "Sales funnel" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /^Open pipeline by stage:/ }),
  ).toBeVisible();
});

test("screenshots of the dashboard and pipeline for comparison with mockup B", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.locator(".recharts-area-curve")).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/pipeline.png",
    fullPage: true,
  });
});

import type { Page } from "@playwright/test";
import { allowProblems, test, expect, useDarkMode } from "./fixtures";
import { card, column, dragCard, reseed } from "./helpers";

test.beforeEach(() => reseed());

const LIGHT_PAGE = "rgb(244, 244, 242)";
const DARK_PAGE = "rgb(42, 42, 41)";

const darkSwitch = (page: Page) =>
  page.getByRole("switch", { name: "Dark mode" });
const html = (page: Page) => page.locator("html");

async function expectMode(page: Page, mode: "light" | "dark") {
  await expect(html(page)).toHaveAttribute("data-theme", mode);
  await expect(darkSwitch(page)).toHaveAttribute(
    "aria-checked",
    String(mode === "dark"),
  );
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    mode === "dark" ? DARK_PAGE : LIGHT_PAGE,
  );
}

test("the switch turns dark mode on and off, and the choice is kept after a reload", async ({
  page,
}) => {
  await page.goto("/");
  await expectMode(page, "light");

  await darkSwitch(page).click();
  await expectMode(page, "dark");
  await page.reload();
  await expectMode(page, "dark");

  await darkSwitch(page).click();
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
});

test("the switch is in the sidebar on every section, and the mode holds between them", async ({
  page,
}) => {
  await page.goto("/");
  await darkSwitch(page).click();
  const sections = page.getByRole("navigation", { name: "Sections" });
  for (const name of [
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
    "Dashboard",
  ]) {
    await sections.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectMode(page, "dark");
  }
});

test("a saved dark mode is set before the app's code runs, so light never flashes", async ({
  page,
  problems,
}) => {
  await useDarkMode(page);
  // Block the app itself: only the inline script in index.html can set the mode.
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  allowProblems(problems, /net::ERR_FAILED|Failed to load resource/);
});

test("anything other than dark in storage opens in light mode", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("accountable-theme", "purple"),
  );
  await page.goto("/");
  await expectMode(page, "light");
});

test("the switch works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    if (await darkSwitch(page).evaluate((el) => el === document.activeElement))
      break;
  }
  await expect(darkSwitch(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expectMode(page, "dark");
  await page.keyboard.press("Space");
  await expectMode(page, "light");
});

test("forms, dialogs and messages follow dark mode", async ({
  page,
  problems,
}) => {
  await useDarkMode(page);
  const darkPanel = "rgb(10, 10, 10)";

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS(
    "background-color",
    darkPanel,
  );
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: "Actions for Records migration" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCSS(
    "background-color",
    darkPanel,
  );
  await page.keyboard.press("Escape");

  await page.route("**/api/deals/*/move", (route) => route.abort());
  await page.goto("/pipeline");
  await dragCard(
    page,
    card(page, "Broker portal"),
    column(page, "Negotiation").getByTestId("deal-card").first(),
    "above",
  );
  const toast = page.getByRole("status").locator("div", {
    hasText: "Couldn't move the deal. It's back where it was.",
  });
  await expect(toast).toHaveCSS("background-color", "rgb(244, 244, 242)");
  await expect(toast).toHaveCSS("color", "rgb(10, 10, 10)");
  allowProblems(problems, /net::ERR_FAILED/); // the failed save this test causes
});

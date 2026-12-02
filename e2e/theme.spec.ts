import type { Page } from "@playwright/test";
import { allowProblems, test, expect, useDarkMode } from "./fixtures";
import {
  TEST_USER,
  card,
  column,
  dragCard,
  reseed,
  signInForm,
} from "./helpers";

test.beforeEach(() => reseed());

const LIGHT_PAGE = "rgb(244, 244, 242)";
const DARK_PAGE = "rgb(42, 42, 41)";
type Choice = "Light" | "Dark" | "System";

const html = (page: Page) => page.locator("html");
const menuButton = (page: Page) =>
  page.getByRole("button", { name: `Account menu for ${TEST_USER.name}` });
const choice = (page: Page, name: Choice) =>
  page.getByRole("menuitemradio", { name });

async function choose(page: Page, name: Choice): Promise<void> {
  await menuButton(page).click();
  await choice(page, name).click();
  await expect(page.getByRole("menu")).toBeHidden();
}

/** Opens the menu, checks which choice is ticked, and closes it again. */
async function expectChoice(page: Page, name: Choice): Promise<void> {
  await menuButton(page).click();
  await expect(choice(page, name)).toHaveAttribute("aria-checked", "true");
  for (const other of (["Light", "Dark", "System"] as const).filter(
    (c) => c !== name,
  ))
    await expect(choice(page, other)).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
}

async function expectMode(page: Page, mode: "light" | "dark") {
  await expect(html(page)).toHaveAttribute("data-theme", mode);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    mode === "dark" ? DARK_PAGE : LIGHT_PAGE,
  );
}

/** Marks the window, so a later check can tell the page wasn't reloaded. */
const markWindow = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { notReloaded: boolean }).notReloaded = true;
  });
const stillSameWindow = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { notReloaded?: boolean }).notReloaded === true,
  );

test("a browser that has never chosen starts on System", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expectMode(page, "light");
  await expectChoice(page, "System");
  expect(
    await page.evaluate(() => localStorage.getItem("accountable-theme")),
  ).toBeNull();
});

test("choosing Dark, then Light, changes the page and survives a reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await markWindow(page);
  await choose(page, "Dark");
  await expectMode(page, "dark");
  expect(await stillSameWindow(page)).toBe(true);
  await page.reload();
  await expectMode(page, "dark");
  await expectChoice(page, "Dark");

  await choose(page, "Light");
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
  await expectChoice(page, "Light");
});

test("System follows the device, and switches without a reload when the device does", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "Light");
  await expectMode(page, "light");
  await choose(page, "System");
  await expectMode(page, "dark");

  await markWindow(page);
  await page.emulateMedia({ colorScheme: "light" });
  await expectMode(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectMode(page, "dark");
  expect(await stillSameWindow(page)).toBe(true);

  await page.reload();
  await expectMode(page, "dark");
  await expectChoice(page, "System");
});

test("Light and Dark ignore the device's setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "Light");
  await expectMode(page, "light");
  await choose(page, "Dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectMode(page, "dark");
});

test("anything unknown in storage means System", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() =>
    localStorage.setItem("accountable-theme", "purple"),
  );
  await page.goto("/");
  await expectMode(page, "dark");
  await expectChoice(page, "System");
});

test("the menu's theme works from the keyboard", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  for (let i = 0; i < 8; i++) {
    if (
      await choice(page, "Dark").evaluate((el) => el === document.activeElement)
    )
      break;
    await page.keyboard.press("ArrowDown");
  }
  await expect(choice(page, "Dark")).toBeFocused();
  await page.keyboard.press("Space");
  await expectMode(page, "dark");
  await expect(page.getByRole("menu")).toBeHidden();
});

test("the mode holds across every section", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await choose(page, "Dark");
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

test.describe("signed out", () => {
  test.use({ signedInAs: null });

  test("the sign-in screen follows the saved choice", async ({ page }) => {
    await useDarkMode(page);
    await page.goto("/");
    await expect(signInForm(page).heading).toBeVisible();
    await expectMode(page, "dark");
  });

  test("on System, the sign-in screen follows the device without a reload", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(signInForm(page).heading).toBeVisible();
    await expectMode(page, "light");

    await markWindow(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await expectMode(page, "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expectMode(page, "light");
    expect(await stillSameWindow(page)).toBe(true);
  });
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

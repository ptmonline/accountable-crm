import { test, expect, allowProblems } from "./fixtures";
import {
  BACKEND_URL,
  NO_NAME,
  PASSWORD,
  TEST_USER,
  reseed,
  signIn,
  signInForm,
} from "./helpers";

test.beforeAll(() => reseed());
test.use({ signedInAs: null });

for (const address of ["/", "/deals", "/deals/1"]) {
  test(`signed out, ${address} shows the sign-in screen`, async ({ page }) => {
    await page.goto(address);
    await expect(signInForm(page).heading).toBeVisible();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole("navigation")).toHaveCount(0); // no sidebar
    // The test sign-in lists its made-up users and their password, so anyone can sign in.
    await expect(page.getByText(TEST_USER.email)).toBeVisible();
    await expect(page.getByText(PASSWORD)).toBeVisible();
  });
}

test("an API request with no token is refused", async ({ request }) => {
  const response = await request.get(`${BACKEND_URL}/api/organizations`);
  expect(response.status()).toBe(401);
  expect((await response.json()).errors[0].message).toBe("Sign in to continue");
  // The two open routes still answer.
  expect((await request.get(`${BACKEND_URL}/api/health`)).ok()).toBe(true);
  const config = await request.get(`${BACKEND_URL}/api/auth/config`);
  expect((await config.json()).mode).toBe("test");
});

test("both fields are required", async ({ page }) => {
  await page.goto("/");
  await signInForm(page).button.click();
  await expect(page.getByText("Enter your email")).toBeVisible();
  await expect(page.getByText("Enter your password")).toBeVisible();
  await expect(signInForm(page).heading).toBeVisible();
});

test("a wrong password shows its message", async ({ page, problems }) => {
  await page.goto("/");
  const form = signInForm(page);
  await form.email.fill(TEST_USER.email);
  await form.password.fill("not-the-password");
  await form.button.click();
  await expect(
    page.getByText("That email and password don't match."),
  ).toBeVisible();
  await expect(form.heading).toBeVisible();
  // The browser logs the refused request; that's expected here.
  allowProblems(problems, /401/);
});

test("signing in on a deal's address opens that deal, and a reload keeps you signed in", async ({
  page,
}) => {
  await page.goto("/deals/1");
  await signIn(page, TEST_USER);
  const heading = page.getByRole("heading", {
    level: 1,
    name: "POS refresh, phase 2",
  });
  await expect(heading).toBeVisible();
  await expect(page).toHaveURL("/deals/1");

  await page.reload();
  await expect(heading).toBeVisible();
  await expect(signInForm(page).heading).toHaveCount(0);
});

test.describe("signed in", () => {
  test.use({ signedInAs: TEST_USER });

  test("the top bar shows Test User's initials", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("banner");
    await expect(banner).toHaveCount(1); // only the top bar
    await expect(
      banner.getByRole("combobox", { name: "Search", exact: true }),
    ).toBeVisible();
    const button = banner.getByRole("button", {
      name: "Account menu for Test User",
    });
    await expect(button).toHaveText("TU");
    await button.click();
    const menu = page.getByRole("menu");
    await expect(menu).toContainText("Test User");
    await expect(menu).toContainText(TEST_USER.email);
  });

  test("signing out shows the sign-in screen, and the back button doesn't show the old page", async ({
    page,
  }) => {
    await page.goto("/organizations");
    await page.getByRole("link", { name: "Northwind Traders" }).click();
    const heading = page.getByRole("heading", {
      level: 1,
      name: "Northwind Traders",
    });
    await expect(heading).toBeVisible();

    await page
      .getByRole("button", { name: "Account menu for Test User" })
      .click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(signInForm(page).heading).toBeVisible();
    await expect(heading).toHaveCount(0);

    await page.goBack();
    await expect(signInForm(page).heading).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "Organizations" }),
    ).toHaveCount(0);
    await page.reload();
    await expect(signInForm(page).heading).toBeVisible();
  });

  test("the theme stays after signing out", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", {
      name: "Account menu for Test User",
    });
    await button.click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await button.click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(signInForm(page).heading).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});

test.describe("signed in with no display name", () => {
  test.use({ signedInAs: NO_NAME });

  test("the initials come from the email", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", {
      name: `Account menu for ${NO_NAME.email}`,
    });
    await expect(button).toHaveText("N");
  });
});

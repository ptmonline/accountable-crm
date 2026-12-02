import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import type { Locator, Page } from "@playwright/test";

export const ROOT = resolve(import.meta.dirname, "..");
export const TEST_DB = "data/test.db";
export const TODAY = "2026-11-27";
export const BACKEND_URL = "http://127.0.0.1:8001";

/** The settings every test server and command gets: never from `.env`, never Supabase. */
export function testEnv(db = TEST_DB): Record<string, string> {
  return {
    DATABASE_URL: `sqlite:///${db}`,
    ACCOUNTABLE_TEST_SIGN_IN: "1",
    ACCOUNTABLE_TODAY: TODAY,
    // Blank, in case the shell exported them from `.env`.
    SUPABASE_URL: "",
    SUPABASE_PUBLISHABLE_KEY: "",
  };
}

/** Resets the test database to the sample data, the same way `npm run seed` does. */
export function reseed(db = TEST_DB): void {
  execFileSync("uv", ["run", "python", "-m", "backend.seed"], {
    cwd: ROOT,
    env: { ...process.env, ...testEnv(db) },
    stdio: "pipe",
  });
}

/** The made-up users of the test sign-in (decision 16). */
export const PASSWORD = "test-password";
export const TEST_USER = { email: "test@example.com", name: "Test User" };
export const SECOND_TESTER = {
  email: "second@example.com",
  name: "Second Tester",
};
export const NO_NAME = { email: "noname@example.com", name: null };
export type TestUser = { email: string; name: string | null };

/** The sign-in form, which shows at any address while signed out. */
export const signInForm = (page: Page) => ({
  heading: page.getByRole("heading", { name: "Sign in", exact: true }),
  email: page.getByLabel("Email"),
  password: page.getByLabel("Password"),
  button: page.getByRole("button", { name: "Sign in" }),
});

/**
 * Signs in through the sign-in screen, on whatever page is open (the home page if none is),
 * and waits until the app shows.
 */
export async function signIn(
  page: Page,
  user: TestUser,
  password = PASSWORD,
): Promise<void> {
  if (page.url() === "about:blank") await page.goto("/");
  const form = signInForm(page);
  await form.email.fill(user.email);
  await form.password.fill(password);
  await form.button.click();
  await form.heading.waitFor({ state: "hidden" });
}

/** A token for a made-up user, for calling a test backend's API directly. */
export async function apiToken(
  user: TestUser = TEST_USER,
  backend = BACKEND_URL,
): Promise<string> {
  const response = await fetch(`${backend}/api/auth/test-sign-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: user.email, password: PASSWORD }),
  });
  if (!response.ok) throw new Error(`Test sign-in failed: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

/** A date `days` from the fixed today, as YYYY-MM-DD. */
export function fromToday(days: number): string {
  const d = new Date(`${TODAY}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const column = (page: Page, stage: string) =>
  page.getByRole("region", { name: `${stage} column` });
export const card = (page: Page, name: string) =>
  page.getByTestId("deal-card").filter({ hasText: name });

export async function cardNames(page: Page, stage: string): Promise<string[]> {
  return column(page, stage)
    .getByTestId("deal-card")
    .locator("p:first-child")
    .allTextContents();
}

/**
 * Drags a card with the mouse in small steps (dnd-kit needs several moves to start and
 * track a drag). `where` is "above" or "below" the target card, or "into" a column.
 */
export async function dragCard(
  page: Page,
  source: Locator,
  target: Locator,
  where: "above" | "below" | "into" = "above",
): Promise<void> {
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  const startX = from.x + from.width / 2;
  const startY = from.y + 20;
  const endX = to.x + to.width / 2;
  const endY =
    where === "above"
      ? to.y + 6
      : where === "below"
        ? to.y + to.height - 6
        : to.y + to.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 4, startY + 4, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(endX, endY + (where === "below" ? 2 : -2), {
    steps: 3,
  });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

/** Text of a money figure as a number: "US$ 1,234" becomes 1234. */
export function dollars(text: string | null): number {
  return Number((text ?? "").replace(/[^0-9-]/g, ""));
}

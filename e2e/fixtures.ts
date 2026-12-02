import {
  test as base,
  expect,
  type Browser,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, TEST_USER, type TestUser } from "./helpers";

/** Records console errors, uncaught page errors and requests to any host other than this computer. */
async function watch(page: Page, problems: string[]): Promise<void> {
  page.on("console", (message) => {
    if (message.type() === "error")
      problems.push(`console error: ${message.text()}`);
  });
  page.on("pageerror", (error) =>
    problems.push(`page error: ${error.message}`),
  );
  await page.route(
    (url) => !["127.0.0.1", "localhost"].includes(url.hostname),
    async (route) => {
      problems.push(`outside request: ${route.request().url()}`);
      await route.abort();
    },
  );
}

/**
 * Every test fails on a console error, an uncaught page error,
 * or a request to any host other than this computer, which is what proves the tests never
 * reach Supabase. Tests that cause an error on purpose take `problems` and drop it with
 * allowProblems.
 *
 * Every test starts signed in as Test User. A spec that needs to start signed out, or as
 * someone else, sets `test.use({ signedInAs: null })` or `test.use({ signedInAs: SECOND_TESTER })`.
 * `openAs` opens a second browser, signed in as another user, watched the same way.
 */
export const test = base.extend<{
  problems: string[];
  signedInAs: TestUser | null;
  signedIn: void;
  openAs: (user: TestUser) => Promise<Page>;
}>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      await watch(page, problems);
      await use(problems);
      expect(problems, "console errors or outside requests").toEqual([]);
    },
    { auto: true },
  ],
  signedInAs: [TEST_USER, { option: true }],
  signedIn: [
    async ({ page, signedInAs, problems }, use) => {
      void problems; // watching starts before the first page load
      if (signedInAs) await signIn(page, signedInAs);
      await use();
    },
    { auto: true },
  ],
  openAs: async ({ browser, problems, baseURL, viewport, locale }, use) => {
    const opened: Awaited<ReturnType<Browser["newContext"]>>[] = [];
    await use(async (user) => {
      const context = await browser.newContext({ baseURL, viewport, locale });
      opened.push(context);
      const page = await context.newPage();
      await watch(page, problems);
      await signIn(page, user);
      return page;
    });
    for (const context of opened) await context.close();
  },
});

export { expect };

/** For a test that causes an error on purpose: drops the console errors that match. */
export function allowProblems(problems: string[], pattern: RegExp): void {
  const kept = problems.filter((p) => !pattern.test(p));
  problems.splice(0, problems.length, ...kept);
}

/** Checks the page's color contrast with axe. */
export async function expectNoContrastFailures(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .analyze();
  const failures = results.violations.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
  );
  expect(failures, "color-contrast failures").toEqual([]);
}

/** Opens the app in dark mode on every load of this page, as if the user had chosen it before. */
export async function useDarkMode(page: Page): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem("accountable-theme", "dark"),
  );
}

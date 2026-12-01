import { test as base, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Every test fails on a console error, an uncaught page error,
 * or a request to any host other than this computer.
 * Tests that cause an error on purpose take `problems` and drop it with allowProblems.
 */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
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
      await use(problems);
      expect(problems, "console errors or outside requests").toEqual([]);
    },
    { auto: true },
  ],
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

import {
  allowProblems,
  test,
  expect,
  expectNoContrastFailures,
  useDarkMode,
} from "./fixtures";
import { TEST_USER, reseed, signInForm } from "./helpers";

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

for (const mode of ["light", "dark"] as const) {
  test.describe(`${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      if (mode === "dark") await useDarkMode(page);
    });

    for (const [name, path] of PAGES) {
      test(`axe finds no contrast failures on the ${name} page in ${mode} mode`, async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expectNoContrastFailures(page);
      });
    }

    test(`axe finds no contrast failures in the forms and the delete dialog in ${mode} mode`, async ({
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

    test(`axe finds no contrast failures in the open search results in ${mode} mode`, async ({
      page,
    }) => {
      await page.goto("/");
      await page
        .getByRole("combobox", { name: "Search", exact: true })
        .fill("an");
      await expect(page.getByRole("option").first()).toBeVisible();
      await page.keyboard.press("ArrowDown"); // the highlighted row too
      await expect(page.getByRole("option").first()).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expectNoContrastFailures(page);
    });

    test(`axe finds no contrast failures in the open user menu in ${mode} mode`, async ({
      page,
    }) => {
      await page.goto("/");
      await page
        .getByRole("button", { name: `Account menu for ${TEST_USER.name}` })
        .click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expectNoContrastFailures(page);
    });

    test.describe("signed out", () => {
      test.use({ signedInAs: null });

      test(`axe finds no contrast failures on the sign-in screen in ${mode} mode`, async ({
        page,
        problems,
      }) => {
        await page.goto("/");
        const form = signInForm(page);
        await expect(form.heading).toBeVisible();
        await expectNoContrastFailures(page);

        await form.button.click(); // the required-field messages
        await expect(page.getByText("Enter your email")).toBeVisible();
        await expectNoContrastFailures(page);

        await form.email.fill(TEST_USER.email);
        await form.password.fill("not-the-password");
        await form.button.click();
        await expect(
          page.getByText("That email and password don't match."),
        ).toBeVisible();
        await expectNoContrastFailures(page);
        allowProblems(problems, /401/); // the refused sign-in
      });
    });
  });
}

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

test("screenshots of the dashboard and pipeline in light and dark mode", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  for (const mode of ["light", "dark"] as const) {
    await page.goto("/");
    await page.evaluate(
      (chosen) => localStorage.setItem("accountable-theme", chosen),
      mode,
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    await expect(page.locator(".recharts-area-curve")).toBeVisible();
    await page.screenshot({
      path: `test-results/screenshots/dashboard-${mode}.png`,
      fullPage: true,
    });
    await page.goto("/pipeline");
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await page.screenshot({
      path: `test-results/screenshots/pipeline-${mode}.png`,
      fullPage: true,
    });
  }
});

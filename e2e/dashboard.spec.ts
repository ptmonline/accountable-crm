import { test, expect } from "./fixtures";
import { apiToken, dollars, fromToday, reseed } from "./helpers";

test.beforeEach(() => reseed());

test("the dashboard's figures match the API for the seeded data", async ({
  page,
}) => {
  await page.goto("/");
  const api = await (
    await page.request.get("/api/dashboard", {
      headers: { Authorization: `Bearer ${await apiToken()}` },
    })
  ).json();
  const h = api.headline;
  const money = (n: number) => `US$ ${n.toLocaleString("en-US")}`;
  await expect(page.getByTestId("revenue-12m")).toHaveText(
    money(h.revenue_12m),
  );
  await expect(page.getByTestId("revenue-this-month")).toHaveText(
    money(h.revenue_this_month),
  );
  await expect(page.getByTestId("open-value")).toHaveText(money(h.open_value));
  await expect(page.getByTestId("open-expected")).toHaveText(
    money(h.open_expected),
  );
  await expect(page.getByTestId("win-rate")).toHaveText(`${h.win_rate_pct}%`);
  await expect(page.getByText(`${h.change_pct}% on October`)).toBeVisible();
  await expect(
    page.getByText(`${api.follow_ups.overdue.length} follow-ups overdue`),
  ).toBeVisible();

  const overdue = page
    .getByRole("list", { name: /Overdue/ })
    .getByRole("listitem");
  const comingUp = page
    .getByRole("list", { name: /Coming up/ })
    .getByRole("listitem");
  await expect(overdue).toHaveCount(api.follow_ups.overdue.length);
  await expect(comingUp).toHaveCount(api.follow_ups.coming_up.length);

  for (const band of api.funnel) {
    await expect(
      page.getByRole("region", { name: "Sales funnel" }).or(
        page.locator("section", {
          has: page.getByRole("heading", { name: "Sales funnel" }),
        }),
      ),
    ).toContainText(money(band.value));
  }
  const byStage = page.locator("section", {
    has: page.getByRole("heading", { name: "Open pipeline by stage" }),
  });
  for (const stage of api.pipeline_by_stage) {
    await expect(byStage).toContainText(`${money(stage.expected)} expected`);
  }
  const recent = page
    .locator("section", {
      has: page.getByRole("heading", { name: "Recent activity" }),
    })
    .getByRole("listitem");
  await expect(recent).toHaveCount(10);
});

test("marking a deal Won changes revenue this month", async ({ page }) => {
  await page.goto("/");
  const before = dollars(
    await page.getByTestId("revenue-this-month").textContent(),
  );
  await page.goto("/deals");
  await page.getByRole("link", { name: "Driver app" }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await expect(page.getByRole("main")).toContainText("100%");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect
    .poll(async () =>
      dollars(await page.getByTestId("revenue-this-month").textContent()),
    )
    .toBe(before + 48500);
  const recent = page.locator("section", {
    has: page.getByRole("heading", { name: "Recent activity" }),
  });
  await expect(recent.getByRole("listitem").first()).toContainText(
    "Moved from Proposal to Won",
  );
});

test("a new follow-up shows under Coming up, and marking it done removes it", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Ben Carter" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel(/What happened/).fill("Send Ben the renewal terms");
  await panel.getByLabel("Follow-up date").fill(fromToday(3));
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  const comingUp = page.getByRole("list", { name: /Coming up/ });
  await expect(comingUp).toContainText("Send Ben the renewal terms");
  await expect(
    comingUp
      .getByRole("listitem")
      .filter({ hasText: "Send Ben the renewal terms" }),
  ).toContainText("30 Nov");

  await page
    .getByRole("checkbox", { name: "Mark done: Send Ben the renewal terms" })
    .click();
  const followUps = page.locator("section", {
    has: page.getByRole("heading", { name: "Follow-ups" }),
  });
  await expect(followUps.getByText("Send Ben the renewal terms")).toHaveCount(
    0,
  );
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(followUps.getByText("Send Ben the renewal terms")).toHaveCount(
    0,
  );
});

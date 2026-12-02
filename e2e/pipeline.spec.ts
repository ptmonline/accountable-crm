import { allowProblems, test, expect, useDarkMode } from "./fixtures";
import { card, cardNames, column, dollars, dragCard, reseed } from "./helpers";

test.beforeEach(() => reseed());

test("dragging a card to another column changes its stage and probability, and the deals list shows both", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await dragCard(
    page,
    card(page, "Project costing tool"),
    card(page, "Supplier EDI link"),
    "above",
  );
  await expect(
    column(page, "Qualified").getByTestId("deal-card").first(),
  ).toContainText("Project costing tool");
  await expect(card(page, "Project costing tool")).toContainText("25%");
  await page.waitForLoadState("networkidle");

  await page.goto("/deals");
  const row = page.locator("tr", { hasText: "Project costing tool" });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");

  await page.goto("/pipeline");
  await expect
    .poll(async () => (await cardNames(page, "Qualified"))[0])
    .toBe("Project costing tool");
});

test("a card dropped higher or lower in its own column stays there after a refresh", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Driver app",
      "Client onboarding",
      "Single sign-on rollout",
      "Loyalty programme",
    ]);
  await dragCard(
    page,
    card(page, "Loyalty programme"),
    card(page, "Driver app"),
    "above",
  );
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Loyalty programme",
      "Driver app",
      "Client onboarding",
      "Single sign-on rollout",
    ]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Loyalty programme",
      "Driver app",
      "Client onboarding",
      "Single sign-on rollout",
    ]);

  await dragCard(
    page,
    card(page, "Driver app"),
    card(page, "Single sign-on rollout"),
    "below",
  );
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Loyalty programme",
      "Client onboarding",
      "Single sign-on rollout",
      "Driver app",
    ]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Loyalty programme",
      "Client onboarding",
      "Single sign-on rollout",
      "Driver app",
    ]);
  // Within a column the probability stays the same.
  await expect(card(page, "Driver app")).toContainText("50%");
});

test("the totals change as soon as a card drops", async ({ page }) => {
  // Hold the save, so the totals can only have come from the drop itself.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/pipeline");
  const boardValue = dollars(
    await page.getByTestId("board-value").textContent(),
  );
  const boardCount = Number(
    await page.getByTestId("board-count").textContent(),
  );
  const wonValue = dollars(
    await page.getByTestId("column-value-Won").textContent(),
  );

  await dragCard(
    page,
    card(page, "Self-checkout trial"),
    column(page, "Won").getByTestId("deal-card").first(),
    "above",
  );
  await expect(page.getByTestId("board-count")).toHaveText(
    String(boardCount - 1),
  );
  expect(dollars(await page.getByTestId("board-value").textContent())).toBe(
    boardValue - 39000,
  );
  expect(
    dollars(await page.getByTestId("column-value-Won").textContent()),
  ).toBe(wonValue + 39000);
  await expect(card(page, "Self-checkout trial")).toContainText("100%");
  release();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(column(page, "Won")).toContainText("Self-checkout trial");
});

test("a failed save puts the card back and says so", async ({
  page,
  problems,
}) => {
  await page.route("**/api/deals/*/move", (route) => route.abort());
  await page.goto("/pipeline");
  await dragCard(
    page,
    card(page, "Broker portal"),
    column(page, "Negotiation").getByTestId("deal-card").first(),
    "above",
  );
  await expect(
    page.getByText("Couldn't move the deal. It's back where it was."),
  ).toBeVisible();
  await expect(column(page, "New")).toContainText("Broker portal");
  await expect(column(page, "Negotiation")).not.toContainText("Broker portal");
  allowProblems(problems, /net::ERR_FAILED/); // the failed save this test causes
});

test("a deal added in a column starts at that stage, at the bottom", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await expect(panel.getByLabel(/Stage/)).toHaveValue("Negotiation");
  await panel.getByLabel(/Name/).fill("Fleet telematics renewal");
  await panel
    .getByLabel(/^Organization/)
    .selectOption({ label: "Atlas Freight" });
  await panel.getByLabel(/Value/).fill("45000");
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();
  await expect
    .poll(async () => (await cardNames(page, "Negotiation")).at(-1))
    .toBe("Fleet telematics renewal");
  await expect(card(page, "Fleet telematics renewal")).toContainText("75%");
});

test("late cards are black with a Late badge", async ({ page }) => {
  await page.goto("/pipeline");
  const late = card(page, "Cross-dock expansion");
  await expect(late).toContainText("Late");
  await expect(late).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await expect(card(page, "Records migration")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(
    page.getByTestId("deal-card").filter({ hasText: "Late" }),
  ).toHaveCount(4);
});

test("in dark mode late cards turn near-white with black text", async ({
  page,
}) => {
  await useDarkMode(page);
  await page.goto("/pipeline");
  const late = card(page, "Cross-dock expansion");
  await expect(late).toContainText("Late");
  await expect(late).toHaveCSS("background-color", "rgb(244, 244, 242)");
  await expect(late).toHaveCSS("color", "rgb(10, 10, 10)");
  await expect(card(page, "Records migration")).toHaveCSS(
    "background-color",
    "rgb(10, 10, 10)",
  );
});

test("cards can be moved with the keyboard", async ({ page }) => {
  await page.goto("/pipeline");
  const target = card(page, "Single sign-on rollout");
  await target.focus();
  await page.keyboard.press("Space"); // pick up
  // Each arrow press moves to the next drop target to the right, until the card is in Negotiation.
  for (
    let i = 0;
    i < 3 &&
    !(await cardNames(page, "Negotiation")).includes("Single sign-on rollout");
    i++
  ) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
  }
  await page.keyboard.press("Space"); // drop
  await expect(column(page, "Negotiation")).toContainText(
    "Single sign-on rollout",
  );
  await expect(card(page, "Single sign-on rollout")).toContainText("75%");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(column(page, "Negotiation")).toContainText(
    "Single sign-on rollout",
  );
});

test("clicking a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Records migration").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Records migration" }),
  ).toBeVisible();
});

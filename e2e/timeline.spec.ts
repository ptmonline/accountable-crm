import { test, expect } from "./fixtures";
import { fromToday, reseed } from "./helpers";

test.beforeAll(() => reseed());

const entries = (page: import("@playwright/test").Page) =>
  page.getByRole("list", { name: "Timeline" }).getByRole("listitem");

test("an activity with a follow-up shows newest first on the contact's and the deal's timelines", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Anna Kowalski" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Anna Kowalski" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await expect(
    panel.getByLabel("Contact").locator("option:checked"),
  ).toHaveText(/Anna Kowalski/);
  await panel.getByLabel("Call").check();
  await panel
    .getByLabel(/What happened/)
    .fill("Walked Anna through the migration timeline");
  await panel.getByLabel("Follow-up date").fill(fromToday(4));
  await panel
    .getByLabel("Deal")
    .selectOption({ label: "Records migration (Halcyon Health)" });
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  await expect(entries(page).first()).toContainText(
    "Walked Anna through the migration timeline",
  );
  await expect(entries(page).first()).toContainText("Follow up 1 Dec 2026");
  await expect(
    entries(page).first().getByRole("link", { name: "Records migration" }),
  ).toBeVisible();

  await entries(page)
    .first()
    .getByRole("link", { name: "Records migration" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Records migration" }),
  ).toBeVisible();
  await expect(entries(page).first()).toContainText(
    "Walked Anna through the migration timeline",
  );
  await expect(
    entries(page).first().getByRole("link", { name: "Anna Kowalski" }),
  ).toBeVisible();
});

test("a stage change adds 'Moved from X to Y' at the top of the deal's timeline", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Client onboarding" }).click();
  await page.getByLabel("Stage").selectOption("Negotiation");
  await expect(entries(page).first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await expect(entries(page).first().getByRole("button")).toHaveCount(0); // no edit or delete
  await expect(page.getByRole("main")).toContainText("75%");
  await page.reload();
  await expect(entries(page).first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
});

test("an activity can be edited and deleted", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Anna Kowalski" }).click();
  await page
    .getByRole("button", {
      name: "Edit activity: Walked Anna through the migration timeline",
    })
    .click();
  const panel = page.getByRole("dialog", { name: "Edit activity" });
  await panel
    .getByLabel(/What happened/)
    .fill("Walked Anna through the revised migration timeline");
  await panel.getByLabel("Follow-up done").check();
  await panel.getByRole("button", { name: "Save changes" }).click();
  await expect(panel).toBeHidden();
  await expect(entries(page).first()).toContainText(
    "Walked Anna through the revised migration timeline",
  );
  await expect(
    entries(page).first().getByRole("checkbox", { name: "Done" }),
  ).toBeChecked();

  await page
    .getByRole("button", {
      name: "Delete activity: Walked Anna through the revised migration timeline",
    })
    .click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete this activity?",
  });
  await confirm.getByRole("button", { name: "Delete activity" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(
    page.getByText("Walked Anna through the revised migration timeline"),
  ).toHaveCount(0);
});

test("an empty timeline says what to do", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel(/Name/).fill("Quiet Quentin");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await page.getByRole("link", { name: "Quiet Quentin" }).click();
  await expect(
    page.getByText(
      "No activities yet. Log a call, email or note to start the timeline.",
    ),
  ).toBeVisible();
});

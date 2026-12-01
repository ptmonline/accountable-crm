import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

test("add, search, sort, edit and delete a deal; late deals show Late", async ({
  page,
}) => {
  await page.goto("/deals");
  await expect(page.getByText("30 deals")).toBeVisible();

  // Late deals carry a badge
  await expect(
    page.locator("tbody").getByText("Late", { exact: true }),
  ).toHaveCount(4);
  await expect(
    page.locator("tr", { hasText: "Cross-dock expansion" }),
  ).toContainText("Late");

  // Add, with the contact picker limited to the organization
  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel.getByText("Enter a name")).toBeVisible();
  await expect(panel.getByText("Enter a value")).toBeVisible();
  await panel.getByLabel(/Name/).fill("Warehouse robots");
  await panel
    .getByLabel(/^Organization/)
    .selectOption({ label: "Atlas Freight" });
  await expect(panel.getByLabel("Main contact").locator("option")).toHaveText([
    "No main contact",
    "Amira Haddad",
    "Ben Carter",
    "Leo Fischer",
  ]);
  await panel.getByLabel("Main contact").selectOption({ label: "Leo Fischer" });
  await panel.getByLabel(/Stage/).selectOption("Proposal");
  await expect(panel.getByLabel(/Probability/)).toHaveValue("50");
  await panel.getByLabel(/Value/).fill("64000");
  await panel.getByLabel(/close date/i).fill("2027-02-15");
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText("31 deals")).toBeVisible();
  const row = page.locator("tr", { hasText: "Warehouse robots" });
  await expect(row).toContainText("Atlas Freight");
  await expect(row).toContainText("Leo Fischer");
  await expect(row).toContainText("US$ 64,000");
  await expect(row).toContainText("50%");
  await expect(row).toContainText("US$ 32,000");

  // Search across joined names
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("leo fischer");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("searchbox").fill("");

  // Sort by value: ascending then descending
  await page.getByRole("button", { name: "Value" }).click();
  await expect(page.locator("tbody tr").first()).toContainText("US$ 5,000");
  await page.getByRole("button", { name: "Value" }).click();
  await expect(page.locator("tbody tr").first()).toContainText("US$ 250,000");

  // Edit: a new stage takes its probability
  await page.getByRole("searchbox").fill("Warehouse robots");
  await page
    .getByRole("button", { name: "Actions for Warehouse robots" })
    .click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Warehouse robots" });
  await edit.getByLabel(/Stage/).selectOption("Negotiation");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(
    page.locator("tr", { hasText: "Warehouse robots" }),
  ).toContainText("Negotiation");
  await expect(
    page.locator("tr", { hasText: "Warehouse robots" }),
  ).toContainText("75%");

  // Delete
  await page.getByRole("searchbox").fill("robots");
  await page
    .getByRole("button", { name: "Actions for Warehouse robots" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Warehouse robots?",
  });
  await expect(
    confirm.getByText("Its 1 stage change will be deleted from the history."),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "Delete deal" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(page.getByText("30 deals")).toBeVisible();
});

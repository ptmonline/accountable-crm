import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

const rows = (page: import("@playwright/test").Page) =>
  page.locator("tbody tr");
const firstCells = (page: import("@playwright/test").Page) =>
  page.locator("tbody tr td:first-child").allTextContents();

test("add, search, sort, edit and delete an organization, and every change survives a refresh", async ({
  page,
}) => {
  await page.goto("/organizations");
  await expect(page.getByText("12 organizations")).toBeVisible();

  // Add
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel.getByText("Enter a name")).toBeVisible();
  await panel.getByLabel(/Name/).fill("Acme Robotics");
  await panel.getByLabel("Website").fill("acmerobotics.example");
  await panel.getByLabel("Industry").fill("Manufacturing");
  await panel.getByLabel("Notes").fill("Met at the automation expo.");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText("13 organizations")).toBeVisible();

  // Search, ignoring case
  await page
    .getByRole("searchbox", { name: "Search organizations" })
    .fill("ACME");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("acmerobotics.example");
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByText('No organizations match "zzz".')).toBeVisible();
  await page.getByRole("searchbox").fill("");

  // Sort by name: ascending, then descending, then off
  await page.getByRole("button", { name: "Name" }).click();
  expect((await firstCells(page))[0]).toBe("Acme Robotics");
  await page.getByRole("button", { name: "Name" }).click();
  expect((await firstCells(page))[0]).toBe("Verdant Clinics");
  await page.getByRole("button", { name: "Name" }).click();
  await expect(
    page.getByRole("columnheader", { name: "Name" }),
  ).toHaveAttribute("aria-sort", "none");

  // Sort by open pipeline, largest last
  await page.getByRole("button", { name: "Open pipeline" }).click();
  expect((await firstCells(page)).at(-1)).toBe("Halcyon Health");

  // Edit
  await page.getByRole("button", { name: "Actions for Acme Robotics" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Acme Robotics" });
  await edit.getByLabel(/Name/).fill("Acme Robotics Ltd");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Acme Robotics Ltd" }),
  ).toBeVisible();

  // Delete asks first and names what happens
  await page
    .getByRole("button", { name: "Actions for Northwind Traders" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Northwind Traders?",
  });
  await expect(
    confirm.getByText("Its 3 contacts will be kept with no organization."),
  ).toBeVisible();
  await expect(
    confirm.getByText(
      /^Its 3 deals and \d+ activities linked only to them will be deleted\.$/,
    ),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("link", { name: "Northwind Traders" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Actions for Acme Robotics Ltd" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirmAcme = page.getByRole("alertdialog", {
    name: "Delete Acme Robotics Ltd?",
  });
  await expect(
    confirmAcme.getByText("Nothing else is linked to it."),
  ).toBeVisible();
  await confirmAcme
    .getByRole("button", { name: "Delete organization" })
    .click();
  await expect(confirmAcme).toBeHidden();
  await page.reload();
  await expect(page.getByText("12 organizations")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Acme Robotics Ltd" }),
  ).toHaveCount(0);
});

test("a row opens the organization's page, and the website opens in a new tab", async ({
  page,
}) => {
  await page.goto("/organizations");
  const website = page.getByRole("link", { name: "atlasfreight.example" });
  await expect(website).toHaveAttribute("target", "_blank");
  await page.getByRole("cell", { name: "Logistics" }).first().click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
});

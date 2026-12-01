import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ConfirmDelete, describeImpact } from "./ConfirmDelete";

test("an organization's consequences are worded from the counts", () => {
  expect(
    describeImpact("organizations", {
      contacts_kept: 4,
      deals_deleted: 3,
      activities_deleted: 11,
      activities_kept: 2,
    }),
  ).toEqual([
    "Its 4 contacts will be kept with no organization.",
    "Its 3 deals and 11 activities linked only to them will be deleted.",
    "2 activities also linked to a contact will stay with the contact.",
  ]);
});

test("lines with a zero count are left out", () => {
  expect(
    describeImpact("organizations", {
      contacts_kept: 1,
      deals_deleted: 1,
      activities_deleted: 0,
      activities_kept: 0,
    }),
  ).toEqual([
    "Its 1 contact will be kept with no organization.",
    "Its 1 deal will be deleted.",
  ]);
  expect(
    describeImpact("deals", {
      activities_deleted: 0,
      activities_kept: 0,
      stage_changes_deleted: 0,
    }),
  ).toEqual(["Nothing else is linked to it."]);
});

test("a contact's and a deal's consequences", () => {
  expect(
    describeImpact("contacts", {
      deals_kept: 2,
      activities_deleted: 5,
      activities_kept: 3,
    }),
  ).toEqual([
    "Their 2 deals will be kept with no main contact.",
    "5 activities linked only to them will be deleted.",
    "3 activities also linked to a deal will stay on the deal.",
  ]);
  expect(
    describeImpact("deals", {
      activities_deleted: 4,
      activities_kept: 1,
      stage_changes_deleted: 3,
    }),
  ).toEqual([
    "4 activities linked only to it will be deleted.",
    "1 activity also linked to a contact will stay on the contact.",
    "Its 3 stage changes will be deleted from the history.",
  ]);
});

test("the dialog loads the counts and names the record", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          contacts_kept: 4,
          deals_deleted: 3,
          activities_deleted: 11,
          activities_kept: 0,
        }),
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDelete
        kind="organizations"
        id={7}
        name="Northwind Traders"
        open
        onOpenChange={() => {}}
      />
    </QueryClientProvider>,
  );
  expect(
    screen.getByRole("heading", { name: "Delete Northwind Traders?" }),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(
      "Its 3 deals and 11 activities linked only to them will be deleted.",
    ),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    "/api/organizations/7/delete-impact",
    expect.anything(),
  );
  expect(
    screen.getByRole("button", { name: /Delete organization/ }),
  ).toBeEnabled();
  vi.unstubAllGlobals();
});

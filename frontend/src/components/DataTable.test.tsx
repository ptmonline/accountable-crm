import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { DataTable, type Column } from "./DataTable";

interface Row {
  id: number;
  name: string;
  org: string | null;
  value: number;
}

const rows: Row[] = [
  { id: 1, name: "Renewal", org: "Northwind Traders", value: 5000 },
  { id: 2, name: "apple pilot", org: "Contoso", value: 120000 },
  { id: 3, name: "Bridge deal", org: null, value: 900 },
];

const columns: Column<Row>[] = [
  { id: "name", header: "Name", value: (r) => r.name },
  { id: "org", header: "Organization", value: (r) => r.org },
  {
    id: "value",
    header: "Value",
    value: (r) => r.value,
    cell: (r) => `US$ ${r.value}`,
    numeric: true,
  },
];

function setup(extra: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const user = userEvent.setup();
  render(
    <DataTable
      rows={rows}
      columns={columns}
      getRowId={(r) => r.id}
      getRowLabel={(r) => r.name}
      noun={["deal", "deals"]}
      {...extra}
    />,
  );
  return user;
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);

test("search matches any column, ignoring case, including joined names", async () => {
  const user = setup();
  await user.type(
    screen.getByRole("searchbox", { name: "Search deals" }),
    "NORTHWIND",
  );
  expect(names()).toEqual(["Renewal"]);
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), "APPLE");
  expect(names()).toEqual(["apple pilot"]);
});

test("sorting by a heading goes ascending, then descending, then off", async () => {
  const user = setup();
  const header = screen.getByRole("button", { name: "Name" });
  expect(names()).toEqual(["Renewal", "apple pilot", "Bridge deal"]);
  await user.click(header);
  expect(names()).toEqual(["apple pilot", "Bridge deal", "Renewal"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await user.click(header);
  expect(names()).toEqual(["Renewal", "Bridge deal", "apple pilot"]);
  await user.click(header);
  expect(names()).toEqual(["Renewal", "apple pilot", "Bridge deal"]);
});

test("numbers sort by size, ascending first, and empty values go last", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["Bridge deal", "Renewal", "apple pilot"]);
  await user.click(screen.getByRole("button", { name: "Organization" }));
  expect(names()).toEqual(["apple pilot", "Renewal", "Bridge deal"]);
});

test("the row count and the empty state", async () => {
  const user = setup();
  expect(screen.getByText("3 deals")).toBeInTheDocument();
  await user.type(screen.getByRole("searchbox"), "acme");
  expect(screen.getByText('No deals match "acme".')).toBeInTheDocument();
  expect(screen.getByText("0 deals of 3")).toBeInTheDocument();
});

test("row actions and row clicks", async () => {
  const onEdit = vi.fn();
  const onRowClick = vi.fn();
  const user = setup({
    onRowClick,
    actions: (r) => [
      { label: "Edit", icon: "edit", onSelect: () => onEdit(r.id) },
      { label: "Delete", icon: "trash", onSelect: () => {} },
    ],
  });
  await user.click(
    screen.getByRole("button", { name: "Actions for Bridge deal" }),
  );
  await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(onEdit).toHaveBeenCalledWith(3);
  expect(onRowClick).not.toHaveBeenCalled();
  await user.click(screen.getByText("Renewal"));
  expect(onRowClick).toHaveBeenCalledWith(rows[0]);
});

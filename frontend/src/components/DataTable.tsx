import {
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { useMemo, useState, type ReactNode } from "react";
import { number } from "../lib/format";
import { Icon } from "./Icon";
import { RowActions, type RowAction } from "./RowActions";
import styles from "./DataTable.module.css";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
});

/** What a column sorts by; empty values become undefined so they sort last. */
type SortValue = string | number | undefined;

export interface Column<T extends RowData> {
  id: string;
  header: string;
  /** The value used for sorting. Text sorts ignoring case; numbers sort by size. Empty values go last. */
  value: (row: T) => string | number | null | undefined;
  /** What the cell shows, if not the value itself. */
  cell?: (row: T) => ReactNode;
  /** The text the search box matches, if not the value. */
  searchText?: (row: T) => string | null | undefined;
  /** Money, numbers and dates: right-aligned in JetBrains Mono. */
  numeric?: boolean;
  mono?: boolean;
}

export interface DataTableProps<T extends RowData> {
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T) => number;
  getRowLabel: (row: T) => string;
  /** The record's name, singular and plural: ["deal", "deals"]. */
  noun: [string, string];
  onRowClick?: (row: T) => void;
  actions?: (row: T) => RowAction[];
  /** Extra controls beside the search box, such as filter chips. */
  toolbar?: ReactNode;
  addLabel?: string;
  onAdd?: () => void;
  /** Shown when there are no rows and no search. */
  emptyText?: string;
}

/** Search across every column as you type, ignoring case. Matches what's on screen. */
export function filterRows<T extends RowData>(
  rows: T[],
  columns: Column<T>[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) =>
    columns.some((c) => {
      const text = c.searchText ? c.searchText(row) : c.value(row);
      return text != null && String(text).toLowerCase().includes(q);
    }),
  );
}

export function DataTable<T extends RowData>({
  rows,
  columns,
  getRowId,
  getRowLabel,
  noun,
  onRowClick,
  actions,
  toolbar,
  addLabel,
  onAdd,
  emptyText,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  const filtered = useMemo(
    () => filterRows(rows, columns, query),
    [rows, columns, query],
  );

  const columnDefs = useMemo<ColumnDef<typeof features, T, unknown>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        accessorFn: (row: T): SortValue => {
          const v = c.value(row);
          return v === null || v === "" ? undefined : v;
        },
        sortFn: c.numeric ? "basic" : "text",
        sortUndefined: "last",
        sortDescFirst: false,
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: filtered,
    getRowId: (row: T) => String(getRowId(row)),
    state: { sorting },
    onSortingChange: setSorting,
    enableSortingRemoval: true,
    enableMultiSort: false,
  });

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const sortedRows = table.getRowModel().rows;
  const [one, many] = noun;

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarStart}>
          <div className={styles.search}>
            <Icon name="search" />
            <input
              type="search"
              className="input"
              placeholder={`Search ${many}`}
              aria-label={`Search ${many}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {toolbar}
        </div>
        {onAdd && (
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            <Icon name="plus" />
            {addLabel}
          </button>
        )}
      </div>

      <div className={styles.panel}>
        <table className={styles.table}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = byId.get(header.column.id)!;
                  const sorted = header.column.getIsSorted();
                  const next = header.column.getNextSortingOrder();
                  return (
                    <th
                      key={header.id}
                      className={column.numeric ? styles.right : undefined}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                      }
                    >
                      <button
                        type="button"
                        className={`${styles.sortButton} ${sorted ? styles.sorted : ""}`}
                        onClick={header.column.getToggleSortingHandler()}
                        title={
                          next === "asc"
                            ? "Sort ascending"
                            : next === "desc"
                              ? "Sort descending"
                              : "Clear sorting"
                        }
                      >
                        {column.header}
                        <Icon
                          name={
                            sorted === "asc"
                              ? "arrowUp"
                              : sorted === "desc"
                                ? "arrowDown"
                                : "sortBoth"
                          }
                          size={12}
                        />
                      </button>
                    </th>
                  );
                })}
                {actions && (
                  <th className={styles.actionsCell}>
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {sortedRows.map((row) => (
              <tr
                key={row.id}
                className={onRowClick ? styles.row : undefined}
                onClick={() => onRowClick?.(row.original)}
              >
                {columns.map((c) => (
                  <td
                    key={c.id}
                    className={[
                      c.numeric ? styles.right : "",
                      c.numeric || c.mono ? styles.mono : "",
                    ].join(" ")}
                  >
                    {c.cell ? c.cell(row.original) : c.value(row.original)}
                  </td>
                ))}
                {actions && (
                  <td className={styles.actionsCell}>
                    <RowActions
                      label={getRowLabel(row.original)}
                      actions={actions(row.original)}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {sortedRows.length === 0 && (
          <p className={styles.empty}>
            {query.trim()
              ? `No ${many} match "${query.trim()}".`
              : (emptyText ?? `No ${many} yet.`)}
          </p>
        )}
      </div>
      <p className={styles.footer} aria-live="polite">
        {number(sortedRows.length)} {sortedRows.length === 1 ? one : many}
        {query.trim() && sortedRows.length !== rows.length
          ? ` of ${number(rows.length)}`
          : ""}
      </p>
    </div>
  );
}

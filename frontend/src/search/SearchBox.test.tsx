import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithProviders, reply } from "../test/utils";
import { highlight, SearchBox, toGroups } from "./SearchBox";
import type { SearchResults } from "./types";
import { SEARCH_DELAY_MS } from "./useSearch";

const RESULTS: SearchResults = {
  organizations: [{ id: 1, name: "Northwind Traders", industry: "Retail" }],
  contacts: [
    { id: 10, name: "Nora North", organization_name: "Northwind Traders" },
    { id: 11, name: "Ann Northcote", organization_name: null },
  ],
  deals: [
    {
      id: 5,
      name: "Northwind renewal",
      organization_name: "Northwind Traders",
      stage: "Qualified",
    },
  ],
};
const EMPTY: SearchResults = { organizations: [], contacts: [], deals: [] };

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi(routes);
  renderWithProviders(
    <>
      <SearchBox />
      <Where />
    </>,
  );
  return { calls, box: screen.getByRole("combobox", { name: "Search" }) };
}

const searches = (calls: { path: string }[]) =>
  calls.filter((c) => c.path.startsWith("/search"));

afterEach(() => {
  vi.useRealTimers();
});

describe("SearchBox", () => {
  it("has the placeholder and starts closed", () => {
    const { box } = setup();
    expect(box).toHaveAttribute(
      "placeholder",
      "Search organizations, contacts and deals",
    );
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("fetches nothing for an empty box or one of only spaces", async () => {
    const { calls, box } = setup();
    await userEvent.type(box, "   ");
    await new Promise((r) => setTimeout(r, SEARCH_DELAY_MS + 100));
    expect(searches(calls)).toHaveLength(0);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("waits for typing to pause, then searches once with the trimmed text", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { calls, box } = setup({ "/search?q=north": RESULTS });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: " n" } });
    fireEvent.change(box, { target: { value: " no" } });
    fireEvent.change(box, { target: { value: " north " } });
    act(() => {
      vi.advanceTimersByTime(SEARCH_DELAY_MS - 50);
    });
    expect(searches(calls)).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    await screen.findByRole("listbox");
    expect(searches(calls).map((c) => c.path)).toEqual(["/search?q=north"]);
  });

  it("encodes the text in the address", async () => {
    const { calls, box } = setup({ "/search?q=50%25%20off": EMPTY });
    await userEvent.type(box, "50% off");
    await screen.findByText('Nothing matches "50% off".');
    expect(searches(calls).at(-1)?.path).toBe("/search?q=50%25%20off");
  });

  it("shows the groups in order, each under its heading, with the match in bold", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    const list = await screen.findByRole("listbox");
    const groups = within(list).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-labelledby"))).toHaveLength(
      3,
    );
    expect(groups[0]).toHaveAccessibleName("Organizations");
    expect(groups[1]).toHaveAccessibleName("Contacts");
    expect(groups[2]).toHaveAccessibleName("Deals");
    expect(
      within(groups[1])
        .getAllByRole("option")
        .map((o) => o.getAttribute("aria-label")),
    ).toEqual([
      "Contact, Nora North, Northwind Traders",
      "Contact, Ann Northcote",
    ]);
    const bold = list.querySelectorAll("strong");
    expect([...bold].map((b) => b.textContent)).toEqual([
      "North",
      "North",
      "North",
      "North",
    ]);
    expect(within(groups[0]).getByText("Retail")).toBeInTheDocument();
    expect(within(groups[2]).getByText("Qualified")).toBeInTheDocument();
  });

  it("leaves out a group with no matches", async () => {
    const { box } = setup({
      "/search?q=north": { ...RESULTS, contacts: [] },
    });
    await userEvent.type(box, "north");
    const list = await screen.findByRole("listbox");
    const names = within(list)
      .getAllByRole("group")
      .map((g) => g.getAttribute("aria-labelledby"));
    expect(names).toHaveLength(2);
    expect(within(list).queryByText("Contacts")).not.toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const { box } = setup({ "/search?q=acme": EMPTY });
    await userEvent.type(box, "acme");
    expect(
      await screen.findByText('Nothing matches "acme".'),
    ).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByText("No results")).toHaveAttribute("role", "status");
  });

  it("says when the search fails", async () => {
    const { box } = setup({
      "/search?q=acme": reply(500, {
        errors: [{ field: null, message: "Boom" }],
      }),
    });
    await userEvent.type(box, "acme");
    expect(
      await screen.findByText("Couldn't search. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("announces how many results there are", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    expect(screen.getByText("4 results")).toHaveAttribute("role", "status");
    expect(box).toHaveAttribute("aria-expanded", "true");
    expect(box).toHaveAttribute(
      "aria-controls",
      screen.getByRole("listbox").id,
    );
  });

  it("moves across the groups with the arrow keys, and Enter opens the result and clears the box", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    const options = screen.getAllByRole("option");
    expect(box).not.toHaveAttribute("aria-activedescendant");

    await userEvent.keyboard("{ArrowDown}");
    expect(box).toHaveAttribute("aria-activedescendant", options[0].id);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(box).toHaveAttribute("aria-activedescendant", options[3].id);
    await userEvent.keyboard("{ArrowDown}");
    expect(box).toHaveAttribute("aria-activedescendant", options[0].id);
    await userEvent.keyboard("{ArrowUp}");
    expect(box).toHaveAttribute("aria-activedescendant", options[3].id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(box).toHaveAttribute("aria-activedescendant", options[1].id);

    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/contacts/10");
    expect(box).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("keeps the previous results on screen while the next search loads, but won't open them", async () => {
    let answer: (results: SearchResults) => void = () => {};
    const { box, calls } = setup({
      "/search?q=north": RESULTS,
      "/search?q=northw": () =>
        new Promise<SearchResults>((resolve) => (answer = resolve)),
    });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    await userEvent.type(box, "w");
    await waitFor(() => expect(searches(calls)).toHaveLength(2));

    // Still the results for "north", bolded for "north", but none can be highlighted or opened.
    expect(screen.getAllByRole("option")).toHaveLength(4);
    const nora = screen.getByRole("option", { name: /Nora North/ });
    expect(
      within(nora).getByText("North", { selector: "strong" }),
    ).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(box).not.toHaveAttribute("aria-activedescendant");
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/$/);

    await act(async () => answer({ ...EMPTY, deals: RESULTS.deals }));
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/deals/5");
  });

  it("Enter with nothing highlighted does nothing", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/$/);
    expect(box).toHaveValue("north");
  });

  it("opens a result on click", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await userEvent.click(
      await screen.findByRole("option", {
        name: "Deal, Northwind renewal, Northwind Traders, Qualified",
      }),
    );
    expect(screen.getByTestId("where")).toHaveTextContent("/deals/5");
    expect(box).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens an organization", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/organizations/1");
  });

  it("Escape closes the dropdown, then clears the box on a second press", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box).toHaveValue("north");
    await userEvent.keyboard("{Escape}");
    expect(box).toHaveValue("");
  });

  it("closes when the box loses focus, and opens again on focus", async () => {
    const { box } = setup({ "/search?q=north": RESULTS });
    await userEvent.type(box, "north");
    await screen.findByRole("listbox");
    await userEvent.tab();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.click(box);
    await waitFor(() =>
      expect(screen.getByRole("listbox")).toBeInTheDocument(),
    );
  });
});

describe("highlight", () => {
  const html = (node: ReturnType<typeof highlight>) => {
    const { container } = renderWithProviders(<span>{node}</span>);
    return container.innerHTML;
  };

  it("bolds the first match, ignoring case and spaces at either end", () => {
    expect(html(highlight("Northwind Traders", " TRAD "))).toContain(
      "Northwind <strong",
    );
    expect(html(highlight("Björk Öberg", "öb"))).toMatch(/>Öb<\/strong>erg/);
  });

  it("leaves the name alone when the text isn't in it", () => {
    expect(highlight("Contoso", "acme")).toBe("Contoso");
    expect(highlight("Contoso", "  ")).toBe("Contoso");
  });
});

describe("toGroups", () => {
  it("links each result to its record page", () => {
    const paths = toGroups(RESULTS).flatMap((g) =>
      g.options.map((o) => o.path),
    );
    expect(paths).toEqual([
      "/organizations/1",
      "/contacts/10",
      "/contacts/11",
      "/deals/5",
    ]);
  });
});

import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { App, AppRoutes, makeQueryClient } from "./App";
import { FakeSessionProvider } from "./auth/testing";
import { ToastProvider } from "./components/Toast";
import { mockApi, ORGS } from "./test/utils";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  ); // requests stay pending
});
afterEach(() => vi.unstubAllGlobals());

test.each([
  ["/", /Good (morning|afternoon|evening)/],
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
  ["/nowhere", "This page doesn't exist"],
])("%s opens on a page with its title", (path, title) => {
  render(
    <FakeSessionProvider>
      <QueryClientProvider client={makeQueryClient()}>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </FakeSessionProvider>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: title }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Sections" }),
  ).toBeInTheDocument();
  // The top bar's search box sits above the page, outside its main area.
  const main = screen.getByRole("main");
  expect(main).toContainElement(screen.getByRole("heading", { level: 1 }));
  expect(main).not.toContainElement(
    screen.getByPlaceholderText("Search organizations, contacts and deals"),
  );
  expect(main).not.toContainElement(
    screen.getByRole("button", { name: "Account menu for Test User" }),
  );
  // The theme lives in the user menu now, not in the sidebar.
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(screen.getByRole("complementary")).not.toHaveTextContent(/dark mode/i);
});

test("a fresh mount of the app starts with an empty cache", async () => {
  window.history.pushState({}, "", "/organizations");
  mockApi({ "/organizations": ORGS });
  const { rerender } = render(
    <FakeSessionProvider>
      <App key="first" />
    </FakeSessionProvider>,
  );
  expect(await screen.findByText(ORGS[0].name)).toBeInTheDocument();

  // The next mount's requests stay pending, so anything shown would be cached.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  rerender(
    <FakeSessionProvider>
      <App key="second" />
    </FakeSessionProvider>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: "Organizations" }),
  ).toBeInTheDocument();
  expect(screen.queryByText(ORGS[0].name)).not.toBeInTheDocument();
  window.history.pushState({}, "", "/");
});

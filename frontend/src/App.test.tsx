import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { AppRoutes, makeQueryClient } from "./App";
import { ToastProvider } from "./components/Toast";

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
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: title }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Sections" }),
  ).toBeInTheDocument();
});

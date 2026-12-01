import { screen } from "@testing-library/react";
import { vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

test("the app starts in the page's root element", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  ); // requests stay pending
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await import("./main");
  expect(
    await screen.findByRole("navigation", { name: "Sections" }),
  ).toBeInTheDocument();
});

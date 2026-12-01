import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { applyTheme } from "../lib/theme";
import { Sidebar } from "./Sidebar";
import { ThemeSwitch } from "./ThemeSwitch";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

const html = () => document.documentElement;

test("is a switch named Dark mode, off in light mode", () => {
  render(<ThemeSwitch />);
  expect(screen.getByRole("switch", { name: "Dark mode" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
});

test("a click turns dark mode on and remembers it, a second click turns it off", async () => {
  const user = userEvent.setup();
  render(<ThemeSwitch />);
  const toggle = screen.getByRole("switch", { name: "Dark mode" });

  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-checked", "true");
  expect(html()).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");

  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(html()).toHaveAttribute("data-theme", "light");
  expect(localStorage.getItem("accountable-theme")).toBe("light");
});

test("Space toggles it from the keyboard", async () => {
  const user = userEvent.setup();
  render(<ThemeSwitch />);
  await user.tab();
  expect(screen.getByRole("switch", { name: "Dark mode" })).toHaveFocus();
  await user.keyboard(" ");
  expect(html()).toHaveAttribute("data-theme", "dark");
});

test("starts on when the page is already in dark mode", () => {
  applyTheme("dark");
  render(<ThemeSwitch />);
  expect(screen.getByRole("switch", { name: "Dark mode" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("the sidebar carries the switch", () => {
  render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
  expect(screen.getByRole("switch", { name: "Dark mode" })).toBeInTheDocument();
});

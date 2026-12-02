import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FakeSessionProvider, TEST_USER } from "../auth/testing";
import { THEME_KEY } from "../lib/theme";
import { UserMenu } from "./UserMenu";

function renderMenu(
  props: Partial<Parameters<typeof FakeSessionProvider>[0]> = {},
) {
  return render(
    <FakeSessionProvider {...props}>
      <UserMenu />
    </FakeSessionProvider>,
  );
}

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("the initials are a button named for the user", () => {
  renderMenu({ user: { id: "u1", name: "Maria Lopez", email: "m@x.com" } });
  const trigger = screen.getByRole("button", {
    name: "Account menu for Maria Lopez",
  });
  expect(trigger).toHaveTextContent("ML");
});

test("with no display name, the email names the button", () => {
  renderMenu({ user: { id: "u1", name: null, email: "sam@example.com" } });
  expect(
    screen.getByRole("button", { name: "Account menu for sam@example.com" }),
  ).toHaveTextContent("S");
});

test("the menu shows the name and email, the theme and Sign out", async () => {
  const user = userEvent.setup();
  renderMenu();
  await user.click(screen.getByRole("button", { name: /Account menu/ }));
  const menu = screen.getByRole("menu");
  expect(within(menu).getByText(TEST_USER.name!)).toBeInTheDocument();
  expect(within(menu).getByText(TEST_USER.email)).toBeInTheDocument();
  const group = within(menu).getByRole("group", { name: "Theme" });
  expect(
    within(group)
      .getAllByRole("menuitemradio")
      .map((item) => item.textContent),
  ).toEqual(["Light", "Dark", "System"]);
  // System is checked when nothing has been chosen.
  expect(
    within(group).getByRole("menuitemradio", { name: "System" }),
  ).toHaveAttribute("aria-checked", "true");
  expect(
    within(menu).getByRole("menuitem", { name: "Sign out" }),
  ).toBeInTheDocument();
});

test("choosing Dark switches the mode and remembers it", async () => {
  const user = userEvent.setup();
  renderMenu();
  await user.click(screen.getByRole("button", { name: /Account menu/ }));
  await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");

  await user.click(screen.getByRole("button", { name: /Account menu/ }));
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("the keyboard opens the menu, moves through it and closes it", async () => {
  const user = userEvent.setup();
  renderMenu();
  const trigger = screen.getByRole("button", { name: /Account menu/ });
  trigger.focus();
  await user.keyboard("{Enter}");
  // Opening from the keyboard puts focus on the first item.
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");

  await user.keyboard("{Enter}");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

test("Sign out signs out", async () => {
  const user = userEvent.setup();
  const signOut = vi.fn(async () => {});
  renderMenu({ signOut });
  await user.click(screen.getByRole("button", { name: /Account menu/ }));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});

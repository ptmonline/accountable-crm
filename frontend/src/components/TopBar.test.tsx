import { screen, within } from "@testing-library/react";
import { FakeSessionProvider } from "../auth/testing";
import { renderWithProviders } from "../test/utils";
import { TopBar } from "./TopBar";

test("the top bar holds the search box and the user's initials", () => {
  renderWithProviders(
    <FakeSessionProvider>
      <TopBar />
    </FakeSessionProvider>,
  );
  const bar = screen.getByRole("banner");
  expect(
    within(bar).getByPlaceholderText(
      "Search organizations, contacts and deals",
    ),
  ).toBeInTheDocument();
  expect(
    within(bar).getByRole("button", { name: "Account menu for Test User" }),
  ).toHaveTextContent("TU");
});

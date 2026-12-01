import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { ToastProvider, useToast } from "./Toast";

function Shout({ message }: { message: string }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(message)}>
      Say {message}
    </button>
  );
}

function setup() {
  render(
    <ToastProvider>
      <Shout message="one" />
      <Shout message="two" />
      <Shout message="three" />
      <Shout message="four" />
    </ToastProvider>,
  );
}

afterEach(() => vi.useRealTimers());

test("a message can be dismissed", async () => {
  const user = userEvent.setup();
  setup();
  await user.click(screen.getByRole("button", { name: "Say one" }));
  expect(screen.getByRole("status")).toHaveTextContent("one");
  await user.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("at most three messages show, and each goes after six seconds", () => {
  vi.useFakeTimers();
  setup();
  for (const name of ["one", "two", "three", "four"])
    act(() => screen.getByRole("button", { name: `Say ${name}` }).click());
  const status = screen.getByRole("status");
  expect(status).not.toHaveTextContent("one");
  expect(status).toHaveTextContent("twothreefour");
  act(() => vi.advanceTimersByTime(6000));
  expect(status).toBeEmptyDOMElement();
});

test("without a provider, showing a message does nothing", async () => {
  const user = userEvent.setup();
  render(<Shout message="lost" />);
  await user.click(screen.getByRole("button", { name: "Say lost" }));
  expect(screen.queryByText("lost")).not.toBeInTheDocument();
});

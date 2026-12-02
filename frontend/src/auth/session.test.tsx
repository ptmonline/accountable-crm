import { renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { useSession } from "./session";
import { FakeSessionProvider, TEST_USER } from "./testing";

test("useSession gives the signed-in user and signing out", () => {
  const signOut = vi.fn(async () => {});
  const { result } = renderHook(() => useSession(), {
    wrapper: ({ children }) => (
      <FakeSessionProvider signOut={signOut}>{children}</FakeSessionProvider>
    ),
  });
  expect(result.current.user).toEqual(TEST_USER);
  void result.current.signOut();
  expect(signOut).toHaveBeenCalled();
});

test("useSession needs a signed-in session", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => renderHook(() => useSession())).toThrow(
    "useSession needs a signed-in session",
  );
  vi.restoreAllMocks();
});

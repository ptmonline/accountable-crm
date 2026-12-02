import type { ReactNode } from "react";
import { SessionContext, type SessionUser } from "./session";

export const TEST_USER: SessionUser = {
  id: "test-user",
  name: "Test User",
  email: "test@example.com",
};

/** Stands in for the real sign-in in unit tests that render the app signed in. */
export function FakeSessionProvider({
  user = TEST_USER,
  signOut = async () => {},
  children,
}: {
  user?: SessionUser;
  signOut?: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <SessionContext.Provider value={{ user, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

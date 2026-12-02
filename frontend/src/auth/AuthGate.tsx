import { useMemo } from "react";
import { App } from "../App";
import { SignInPage } from "./SignInPage";
import { SessionContext, useAuth } from "./session";

/**
 * The sign-in screen when signed out, at whatever address was asked for, and
 * the app when signed in. Keying the app by the user means signing out, or in
 * as someone else, starts it afresh with nothing held from before.
 */
export function AuthGate() {
  const { state, signOut } = useAuth();
  const user = state.status === "signed-in" ? state.user : null;
  const session = useMemo(
    () => (user ? { user, signOut } : null),
    [user, signOut],
  );

  if (state.status === "loading") return null;
  if (!session) return <SignInPage />;
  return (
    <SessionContext.Provider value={session}>
      <App key={session.user.id} />
    </SessionContext.Provider>
  );
}

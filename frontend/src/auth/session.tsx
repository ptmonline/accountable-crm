import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { connectAuth } from "../api/client";
import { makeBackend, type AuthBackend, type SignInFailure } from "./backends";
import { loadAuthConfig, type AuthConfig } from "./config";

/** The signed-in person. `name` is their display name in Supabase, if set. */
export interface SessionUser {
  id: string;
  name: string | null;
  email: string;
}

export interface Session {
  user: SessionUser;
  signOut: () => Promise<void>;
}

/** Holds the signed-in session for everything inside the app. */
export const SessionContext = createContext<Session | null>(null);

/** The signed-in user and signing out, for anything inside the app. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a signed-in session");
  return session;
}

export const SESSION_ENDED = "Your session has ended. Sign in again.";

export type AuthState =
  | { status: "loading" }
  | { status: "signed-out"; notice: string | null }
  | { status: "signed-in"; user: SessionUser };

interface Auth {
  state: AuthState;
  /** How to sign in; null until the backend has answered. */
  config: AuthConfig | null;
  signIn: (email: string, password: string) => Promise<SignInFailure | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

/** Signing in and out, for the gate and the sign-in screen. */
export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth needs an AuthProvider");
  return auth;
}

const signedOut = (notice: string | null): AuthState => ({
  status: "signed-out",
  notice,
});

const sameUser = (a: SessionUser, b: SessionUser) =>
  a.id === b.id && a.name === b.name && a.email === b.email;

/** Follows a session change, keeping the same objects when nothing changed. */
function follow(user: SessionUser | null) {
  return (state: AuthState): AuthState => {
    if (!user) return state.status === "signed-out" ? state : signedOut(null);
    if (state.status === "signed-in" && sameUser(state.user, user))
      return state;
    return { status: "signed-in", user };
  };
}

interface Setup {
  config: AuthConfig;
  backend: AuthBackend;
}

async function setUp(): Promise<Setup> {
  const config = await loadAuthConfig();
  return { config, backend: makeBackend(config) };
}

type SetState = (update: (state: AuthState) => AuthState) => void;

/**
 * Gives every request the backend's token and follows its session changes.
 * Done straight away rather than in an effect, so the app's first requests,
 * which its own effects send, already carry the token.
 */
function connect(backend: AuthBackend, setState: SetState) {
  const unsubscribe = backend.subscribe((user) => setState(follow(user)));
  connectAuth({
    token: backend.token,
    onUnauthorized: () => {
      void backend.signOut();
      setState(() => signedOut(SESSION_ENDED));
    },
  });
  return () => {
    unsubscribe();
    connectAuth(null);
  };
}

/** Loads how to sign in, and works out the stored session on start. */
function useSetup(setState: SetState) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const disconnect = useRef<(() => void) | null>(null);

  const install = useCallback(
    (loaded: Setup) => {
      disconnect.current?.();
      disconnect.current = connect(loaded.backend, setState);
      setSetup(loaded);
    },
    [setState],
  );

  useEffect(() => {
    let cancelled = false;
    setUp().then(
      async (loaded) => {
        if (cancelled) return;
        install(loaded);
        const user = await loaded.backend.restore();
        if (!cancelled) setState(follow(user));
      },
      () => !cancelled && setState(() => signedOut(null)),
    );
    return () => {
      cancelled = true;
      disconnect.current?.();
      disconnect.current = null;
    };
  }, [install, setState]);

  return [setup, install] as const;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const [setup, install] = useSetup(setState);

  const signIn = useCallback(
    async (email: string, password: string) => {
      let current = setup;
      if (!current) {
        // The config didn't load on start: try again now.
        current = await setUp().catch(() => null);
        if (!current) return "unreachable" as const;
        install(current);
      }
      const outcome = await current.backend.signIn(email, password);
      if ("failure" in outcome) return outcome.failure;
      setState(follow(outcome.user));
      return null;
    },
    [setup, install],
  );

  const signOut = useCallback(async () => {
    setState(() => signedOut(null));
    await setup?.backend.signOut();
  }, [setup]);

  const auth = useMemo(
    () => ({ state, config: setup?.config ?? null, signIn, signOut }),
    [state, setup, signIn, signOut],
  );
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

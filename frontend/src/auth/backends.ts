import {
  AuthClient,
  isAuthApiError,
  type Session as SupabaseSession,
} from "@supabase/auth-js";
import type { AuthConfig } from "./config";
import type { SessionUser } from "./session";

export type SignInFailure = "mismatch" | "unreachable";

/** One way of signing in: Supabase, or the backend's test sign-in. */
export interface AuthBackend {
  /** The user of a session kept from before, if it's still good. */
  restore: () => Promise<SessionUser | null>;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ user: SessionUser } | { failure: SignInFailure }>;
  signOut: () => Promise<void>;
  token: () => Promise<string | null>;
  /** Hears the session change, such as a sign-out in another tab. */
  subscribe: (onChange: (user: SessionUser | null) => void) => () => void;
}

export function makeBackend(config: AuthConfig): AuthBackend {
  return config.mode === "supabase"
    ? supabaseBackend(config.supabase_url, config.publishable_key)
    : testBackend();
}

function supabaseUser(session: SupabaseSession | null): SessionUser | null {
  if (!session) return null;
  const { id, email, user_metadata } = session.user;
  const name = (user_metadata?.display_name as string | undefined) || null;
  return { id, name, email: email ?? "" };
}

function supabaseBackend(url: string, publishableKey: string): AuthBackend {
  const client = new AuthClient({
    url: `${url}/auth/v1`,
    headers: { apikey: publishableKey },
    storageKey: "accountable-auth",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  });
  return {
    restore: async () => supabaseUser((await client.getSession()).data.session),
    signIn: async (email, password) => {
      const { data, error } = await client.signInWithPassword({
        email,
        password,
      });
      if (!error) return { user: supabaseUser(data.session)! };
      const refused = isAuthApiError(error) && error.status < 500;
      return { failure: refused ? "mismatch" : "unreachable" };
    },
    signOut: async () => {
      await client.signOut({ scope: "local" });
    },
    token: async () =>
      (await client.getSession()).data.session?.access_token ?? null,
    subscribe: (onChange) => {
      const { data } = client.onAuthStateChange((_event, session) =>
        onChange(supabaseUser(session)),
      );
      return () => data.subscription.unsubscribe();
    },
  };
}

const TEST_SESSION_KEY = "accountable-test-session";

interface TestSession {
  access_token: string;
  expires_at: number;
  user: SessionUser;
}

function storedTestSession(): TestSession | null {
  try {
    const stored = localStorage.getItem(TEST_SESSION_KEY);
    const session = stored ? (JSON.parse(stored) as TestSession) : null;
    return session && session.expires_at * 1000 > Date.now() ? session : null;
  } catch {
    return null;
  }
}

async function testSignIn(email: string, password: string) {
  try {
    return await fetch("/api/auth/test-sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return null;
  }
}

function testBackend(): AuthBackend {
  return {
    restore: async () => storedTestSession()?.user ?? null,
    signIn: async (email, password) => {
      const response = await testSignIn(email, password);
      if (response?.status === 401) return { failure: "mismatch" };
      if (!response?.ok) return { failure: "unreachable" };
      const session = (await response.json()) as TestSession;
      localStorage.setItem(TEST_SESSION_KEY, JSON.stringify(session));
      return { user: session.user };
    },
    signOut: async () => localStorage.removeItem(TEST_SESSION_KEY),
    token: async () => storedTestSession()?.access_token ?? null,
    subscribe: (onChange) => {
      const listener = (event: StorageEvent) => {
        if (event.key === TEST_SESSION_KEY)
          onChange(storedTestSession()?.user ?? null);
      };
      window.addEventListener("storage", listener);
      return () => window.removeEventListener("storage", listener);
    },
  };
}

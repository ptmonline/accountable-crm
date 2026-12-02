import { AuthApiError, AuthRetryableFetchError } from "@supabase/auth-js";
import { vi } from "vitest";
import { makeBackend } from "./backends";

const supabase = vi.hoisted(() => ({
  options: null as unknown,
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock("@supabase/auth-js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@supabase/auth-js")>()),
  AuthClient: class {
    constructor(options: unknown) {
      supabase.options = options;
    }
    getSession = supabase.getSession;
    signInWithPassword = supabase.signInWithPassword;
    signOut = supabase.signOut;
    onAuthStateChange = supabase.onAuthStateChange;
  },
}));

const session = (metadata: Record<string, unknown> = {}) => ({
  access_token: "supabase-token",
  user: { id: "u-9", email: "maria@example.com", user_metadata: metadata },
});

const backend = () =>
  makeBackend({
    mode: "supabase",
    supabase_url: "https://project.supabase.co",
    publishable_key: "sb_publishable_x",
  });

test("talks to the project's auth service with the publishable key", () => {
  backend();
  expect(supabase.options).toMatchObject({
    url: "https://project.supabase.co/auth/v1",
    headers: { apikey: "sb_publishable_x" },
    persistSession: true,
    autoRefreshToken: true,
  });
});

test("restores a kept session, named by its display name", async () => {
  supabase.getSession.mockResolvedValue({
    data: { session: session({ display_name: "Maria Lopez" }) },
  });
  expect(await backend().restore()).toEqual({
    id: "u-9",
    name: "Maria Lopez",
    email: "maria@example.com",
  });
  expect(await backend().token()).toBe("supabase-token");
});

test("has no user or token without a session", async () => {
  supabase.getSession.mockResolvedValue({ data: { session: null } });
  expect(await backend().restore()).toBeNull();
  expect(await backend().token()).toBeNull();
});

test("signs in, with no name when none is set", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { session: session() },
    error: null,
  });
  expect(await backend().signIn("maria@example.com", "pw")).toEqual({
    user: { id: "u-9", name: null, email: "maria@example.com" },
  });
});

test("tells a wrong password from an unreachable service", async () => {
  supabase.signInWithPassword.mockResolvedValueOnce({
    data: { session: null },
    error: new AuthApiError(
      "Invalid login credentials",
      400,
      "invalid_credentials",
    ),
  });
  expect(await backend().signIn("a@b.c", "wrong")).toEqual({
    failure: "mismatch",
  });
  supabase.signInWithPassword.mockResolvedValueOnce({
    data: { session: null },
    error: new AuthRetryableFetchError("Failed to fetch", 0),
  });
  expect(await backend().signIn("a@b.c", "pw")).toEqual({
    failure: "unreachable",
  });
});

test("signs out of this session and follows changes", async () => {
  const unsubscribe = vi.fn();
  supabase.onAuthStateChange.mockImplementation((callback) => {
    callback("SIGNED_OUT", null);
    return { data: { subscription: { unsubscribe } } };
  });
  const onChange = vi.fn();
  const stop = backend().subscribe(onChange);
  expect(onChange).toHaveBeenCalledWith(null);
  stop();
  expect(unsubscribe).toHaveBeenCalled();

  supabase.signOut.mockResolvedValue({ error: null });
  await backend().signOut();
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});

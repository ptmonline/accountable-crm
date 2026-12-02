import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
  NEVER,
  OFFLINE,
  anOrganization,
  failure,
  fakeApi,
  type ApiCall,
} from "../test/render";
import { AuthGate } from "./AuthGate";
import { AuthProvider, useAuth } from "./session";

const TEST_CONFIG = {
  mode: "test",
  users: [
    { email: "test@example.com", name: "Test User" },
    { email: "noname@example.com", name: null },
  ],
  password: "test-password",
};

const IN_AN_HOUR = Math.floor(Date.now() / 1000) + 3600;

const testSignIn = ({ body }: ApiCall) => {
  const { email, password } = body as { email: string; password: string };
  return password === "test-password"
    ? {
        access_token: `token-for-${email}`,
        expires_at: IN_AN_HOUR,
        user: { id: "u1", name: "Test User", email },
      }
    : failure(401, {
        errors: [
          { field: null, message: "That email and password don't match." },
        ],
      });
};

function signedInBefore() {
  localStorage.setItem(
    "accountable-test-session",
    JSON.stringify({
      access_token: "kept-token",
      expires_at: IN_AN_HOUR,
      user: { id: "u1", name: "Test User", email: "test@example.com" },
    }),
  );
}

function SignOutButton() {
  const { signOut } = useAuth();
  return <button onClick={() => void signOut()}>Test sign out</button>;
}

function renderGate(path = "/") {
  window.history.replaceState(null, "", path);
  return render(
    <AuthProvider>
      <AuthGate />
      <SignOutButton />
    </AuthProvider>,
  );
}

async function signIn(email = "test@example.com", password = "test-password") {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

const routes = (extra: Record<string, unknown> = {}) => ({
  "/auth/config": TEST_CONFIG,
  "POST /auth/test-sign-in": testSignIn,
  "/organizations": [anOrganization({ name: "Acme Holdings" })],
  ...extra,
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("the sign-in form", () => {
  test("asks for both fields", async () => {
    fakeApi(routes());
    renderGate();
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign in" }),
    );
    expect(await screen.findByText("Enter your email")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
  });

  test("says when the email and password don't match", async () => {
    fakeApi(routes());
    renderGate();
    await signIn("test@example.com", "wrong");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
  });

  test("says when the sign-in service can't be reached", async () => {
    fakeApi(routes({ "POST /auth/test-sign-in": OFFLINE }));
    renderGate();
    await signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the sign-in service. Check your connection and try again.",
    );
  });

  test("says it can't be reached when the config never loaded", async () => {
    fakeApi({ "/auth/config": OFFLINE });
    renderGate();
    await signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the sign-in service.",
    );
  });

  test("shows that it's waiting", async () => {
    fakeApi(routes({ "POST /auth/test-sign-in": NEVER }));
    renderGate();
    await signIn();
    expect(
      await screen.findByRole("button", { name: "Signing in…" }),
    ).toBeDisabled();
  });

  test("lists the made-up users and the password in test mode", async () => {
    fakeApi(routes());
    renderGate();
    const list = await screen.findByRole("region", { name: "Test sign-in" });
    expect(list).toHaveTextContent("test@example.com");
    expect(list).toHaveTextContent("Test User");
    expect(list).toHaveTextContent("noname@example.com");
    expect(list).toHaveTextContent("test-password");
  });

  test("lists no users with Supabase", async () => {
    fakeApi({
      "/auth/config": {
        mode: "supabase",
        supabase_url: "https://example.supabase.co",
        publishable_key: "pk",
      },
    });
    renderGate();
    expect(
      await screen.findByText(
        "No account? Ask whoever runs Accountable to add you.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Test sign-in" }),
    ).not.toBeInTheDocument();
  });
});

describe("the gate", () => {
  test.each(["/", "/deals", "/deals/1"])(
    "shows the sign-in screen at %s when signed out",
    async (path) => {
      fakeApi(routes());
      renderGate(path);
      expect(
        await screen.findByRole("heading", { name: "Sign in" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", { name: "Sections" }),
      ).not.toBeInTheDocument();
    },
  );

  test("opens the page asked for after signing in", async () => {
    fakeApi(routes());
    renderGate("/organizations");
    await signIn();
    expect(await screen.findByText("Acme Holdings")).toBeInTheDocument();
  });

  test("stays signed in from a kept session", async () => {
    signedInBefore();
    fakeApi(routes());
    renderGate("/organizations");
    expect(await screen.findByText("Acme Holdings")).toBeInTheDocument();
  });

  test("forgets an expired session", async () => {
    localStorage.setItem(
      "accountable-test-session",
      JSON.stringify({
        access_token: "old",
        expires_at: 1,
        user: { id: "u1", name: "Test User", email: "test@example.com" },
      }),
    );
    fakeApi(routes());
    renderGate("/organizations");
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });

  test("ends the session on a 401 from any request", async () => {
    signedInBefore();
    fakeApi(routes({ "/organizations": failure(401, {}) }));
    renderGate("/organizations");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your session has ended. Sign in again.",
    );
    expect(
      screen.getByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("accountable-test-session")).toBeNull();
  });

  test("signing out starts the app afresh, with nothing from before", async () => {
    signedInBefore();
    let organizations: unknown = [anOrganization({ name: "Acme Holdings" })];
    fakeApi(routes({ "/organizations": () => organizations }));
    renderGate("/organizations");
    expect(await screen.findByText("Acme Holdings")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Test sign out" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("accountable-test-session")).toBeNull();

    organizations = NEVER;
    await signIn();
    expect(
      await screen.findByRole("heading", { name: "Organizations" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Acme Holdings")).not.toBeInTheDocument();
  });

  test("follows a sign-out in another tab", async () => {
    signedInBefore();
    fakeApi(routes());
    renderGate("/organizations");
    await screen.findByText("Acme Holdings");
    localStorage.removeItem("accountable-test-session");
    window.dispatchEvent(
      new StorageEvent("storage", { key: "accountable-test-session" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });
});

test("requests carry the signed-in user's token", async () => {
  signedInBefore();
  fakeApi(routes());
  renderGate("/organizations");
  await screen.findByText("Acme Holdings");
  const fetchMock = vi.mocked(fetch);
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          url === "/api/organizations" &&
          (init?.headers as Record<string, string>).Authorization ===
            "Bearer kept-token",
      ),
    ).toBe(true),
  );
});

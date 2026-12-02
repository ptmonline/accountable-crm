import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { test, expect } from "./fixtures";
import { ROOT, TEST_DB, apiToken, reseed, testEnv } from "./helpers";

const RESTART_DB = "data/test-restart.db";
const RESTART_URL = "http://127.0.0.1:8002";

test.beforeAll(() => reseed());
test.afterAll(() => {
  for (const suffix of ["", "-journal"])
    rmSync(resolve(ROOT, RESTART_DB + suffix), { force: true });
});

/** Starts a backend of the test's own on port 8002 and waits until it answers. */
async function startBackend(): Promise<ChildProcess> {
  const child = spawn("node", ["scripts/run-backend.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...testEnv(RESTART_DB),
      ACCOUNTABLE_PORT: "8002",
    },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${RESTART_URL}/api/health`)).ok) return child;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error("The restart backend didn't start");
}

async function stopBackend(child: ChildProcess): Promise<void> {
  const exited = new Promise((r) => child.once("exit", r));
  child.kill("SIGTERM");
  await exited;
  // Wait until the port is free.
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${RESTART_URL}/api/health`);
      await new Promise((r) => setTimeout(r, 100));
    } catch {
      return;
    }
  }
}

test("a change survives a restart of the backend", async () => {
  copyFileSync(resolve(ROOT, TEST_DB), resolve(ROOT, RESTART_DB));
  let backend = await startBackend();
  // The test sign-in makes a new key on each start, so each backend gets its own token.
  let auth = {
    Authorization: `Bearer ${await apiToken(undefined, RESTART_URL)}`,
  };
  const created = await fetch(`${RESTART_URL}/api/organizations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...auth },
    body: JSON.stringify({ name: "Still Here Ltd", industry: "Retail" }),
  }).then((r) => r.json());
  await stopBackend(backend);

  backend = await startBackend();
  try {
    auth = {
      Authorization: `Bearer ${await apiToken(undefined, RESTART_URL)}`,
    };
    const organization = await fetch(
      `${RESTART_URL}/api/organizations/${created.id}`,
      { headers: auth },
    ).then((r) => r.json());
    expect(organization.name).toBe("Still Here Ltd");
    const all = await fetch(`${RESTART_URL}/api/organizations`, {
      headers: auth,
    }).then((r) => r.json());
    expect(all).toHaveLength(13); // not reseeded on restart
  } finally {
    await stopBackend(backend);
  }
});

test("the reset command brings back the sample data, and the open page shows it after a refresh", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Actions for Harbor Mutual" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Harbor Mutual" });
  await edit.getByLabel(/Name/).fill("Harbor Mutual Renamed");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Harbor Mutual Renamed" }),
  ).toBeVisible();

  reseed(); // what `npm run seed` does, while the app is running

  await page.reload();
  await expect(
    page.getByRole("link", { name: "Harbor Mutual", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Harbor Mutual Renamed" }),
  ).toHaveCount(0);
  await expect(page.getByText("12 organizations")).toBeVisible();
});

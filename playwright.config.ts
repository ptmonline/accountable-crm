import { defineConfig } from "@playwright/test";
import { testEnv } from "./e2e/helpers";

// The end-to-end tests run their own backend and frontend, on their own ports, against their
// own SQLite database, with "today" fixed and the test sign-in on (decision 16). Nothing comes
// from `.env`: run-backend.mjs reads it only with --env, and the Supabase settings are blanked.
// They never touch data/accountable.db or Supabase.
const BACKEND_PORT = "8001";
const FRONTEND_PORT = 5174;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  use: {
    channel: "chrome",
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    viewport: { width: 1440, height: 900 },
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node scripts/run-backend.mjs",
      url: `http://127.0.0.1:${BACKEND_PORT}/api/health`,
      env: { ...testEnv(), ACCOUNTABLE_PORT: BACKEND_PORT },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev --workspace frontend -- --port ${FRONTEND_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${FRONTEND_PORT}`,
      env: { ACCOUNTABLE_API_URL: `http://127.0.0.1:${BACKEND_PORT}` },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});

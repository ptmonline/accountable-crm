// `npm run dev:test`: starts the backend (port 8000) and the frontend (port 5173) the way
// the end-to-end tests do, with no Supabase and no internet connection: a SQLite database
// of its own (data/dev-test.db, with the sample data) and the test sign-in (decision 16).
// It never reads .env, and drops any Supabase settings already in the environment.
import concurrently from "concurrently";

for (const name of [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
]) {
  delete process.env[name];
}
process.env.DATABASE_URL = "sqlite:///data/dev-test.db";
process.env.ACCOUNTABLE_TEST_SIGN_IN = "1";

const { result } = concurrently(
  [
    {
      name: "api",
      prefixColor: "yellow",
      command: "node scripts/run-backend.mjs --reload",
    },
    {
      name: "web",
      prefixColor: "cyan",
      command: "npm run dev --workspace frontend",
    },
  ],
  { killOthersOn: ["failure"] },
);

result.then(
  () => process.exit(0),
  () => process.exit(1),
);

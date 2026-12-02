// Starts the backend with uv and Uvicorn, the same way on Mac, Linux and Windows.
// Settings come from the environment: ACCOUNTABLE_PORT (default 8000), plus
// DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ACCOUNTABLE_TEST_SIGN_IN and
// ACCOUNTABLE_TODAY, which the backend reads itself.
//   --env          loads .env first, when it exists (`npm run dev`, `npm start`).
//                  Without it .env is never read, which is how the tests run.
//   --host <addr>  the address to listen on (default 127.0.0.1)
//   --reload       restarts the backend when its code changes (`npm run dev`)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);

function option(name, fallback) {
  const index = argv.indexOf(name);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
}

const envFile = resolve(root, ".env");
if (argv.includes("--env") && existsSync(envFile)) process.loadEnvFile(envFile);

const port = process.env.ACCOUNTABLE_PORT || "8000";
const host = option("--host", "127.0.0.1");
const args = ["run", "uvicorn", "backend.main:app", "--host", host];
args.push("--port", port);
if (argv.includes("--reload")) args.push("--reload", "--reload-dir", "backend");

const child = spawn("uv", args, {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

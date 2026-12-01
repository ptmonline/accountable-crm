// Starts the backend with uv and Uvicorn, the same way on Mac, Linux and Windows.
// Settings come from the environment: ACCOUNTABLE_PORT (default 8000), plus
// ACCOUNTABLE_DB and ACCOUNTABLE_TODAY, which the backend reads itself.
// Pass --reload to restart the backend when its code changes (used by `npm run dev`).
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.ACCOUNTABLE_PORT || "8000";
const args = [
  "run",
  "uvicorn",
  "backend.main:app",
  "--host",
  "127.0.0.1",
  "--port",
  port,
];
if (process.argv.includes("--reload"))
  args.push("--reload", "--reload-dir", "backend");

const child = spawn("uv", args, {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

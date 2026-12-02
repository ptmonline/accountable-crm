// Runs a command with .env loaded, when it exists, the same way on Mac, Linux and Windows.
// `npm run seed` uses it: node scripts/with-env.mjs uv run python -m backend.seed
// Settings already in the environment win over .env.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("Usage: node scripts/with-env.mjs <command> [args...]");
  process.exit(2);
}

const envFile = resolve(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const child = spawn(command, args, {
  cwd: root,
  stdio: "inherit",
  env: process.env,
  shell: process.platform === "win32",
});

child.on("error", (error) => {
  console.error(`Could not run ${command}: ${error.message}`);
  process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

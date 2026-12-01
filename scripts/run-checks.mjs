// Runs every check in turn: `npm run check`. With --quick (`npm run check:quick`),
// it runs the unit tests in place of `npm test`, leaving out the end-to-end tests.

import { runSteps } from "./run-steps.mjs";

const quick = process.argv.includes("--quick");

const tests = quick
  ? [
      ["Frontend unit tests (Vitest)", "npm", ["run", "test:frontend"]],
      ["Backend tests (pytest)", "npm", ["run", "test:backend"]],
    ]
  : [["All tests (npm test)", "npm", ["test"]]];

runSteps([
  ["Frontend formatting (Prettier)", "npm", ["run", "format:check:frontend"]],
  ["Frontend lint (ESLint)", "npm", ["run", "lint:frontend"]],
  [
    "Frontend types (tsc)",
    "npm",
    ["run", "typecheck", "--workspace", "frontend"],
  ],
  [
    "Backend formatting (ruff format)",
    "uv",
    ["run", "ruff", "format", "--check", "backend"],
  ],
  ["Backend lint (ruff check)", "uv", ["run", "ruff", "check", "backend"]],
  ["Backend types (ty)", "uv", ["run", "ty", "check", "backend"]],
  [
    "Secrets in git history (gitleaks)",
    "gitleaks",
    ["git", "--no-banner", "--redact", "."],
  ],
  [
    "Secrets in files (gitleaks)",
    "gitleaks",
    ["dir", "--no-banner", "--redact", "."],
  ],
  ...tests,
]);

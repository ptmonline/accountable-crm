// Runs every test set in turn: `npm test`. The unit test sets fail below 80% coverage.

import { runSteps } from "./run-steps.mjs";

runSteps([
  ["Frontend unit tests (Vitest)", "npm", ["run", "test:frontend"]],
  ["Backend tests (pytest)", "npm", ["run", "test:backend"]],
  ["End-to-end tests (Playwright)", "npm", ["run", "test:e2e"]],
]);

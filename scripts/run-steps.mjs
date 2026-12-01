// Runs each step in turn, even when an earlier one fails, then prints a summary.
// Exits with 1 if any step failed, so the npm script that called it fails.

import { spawnSync } from "node:child_process";

export function runSteps(steps) {
  const results = steps.map(([name, command, args]) => {
    console.log(`\n=== ${name} ===\n`);
    const run = spawnSync(command, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (run.error)
      console.error(`Could not run ${command}: ${run.error.message}`);
    return { name, passed: run.status === 0 };
  });

  console.log("\n=== Summary ===");
  for (const { name, passed } of results)
    console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);

  process.exit(results.every((result) => result.passed) ? 0 : 1);
}

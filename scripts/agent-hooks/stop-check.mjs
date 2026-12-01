// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a turn.
// If it fails, it blocks the stop and sends the output back for the agent to fix.
// It blocks only once: when the agent stops again after that (stop_hook_active),
// it lets it stop, so a check the agent can't fix can't keep it looping.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_OUTPUT = 12000;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  cwd: input.cwd || process.cwd(),
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  shell: process.platform === "win32",
});
if (run.status === 0) process.exit(0);

const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
const tail =
  output.length > MAX_OUTPUT ? `…\n${output.slice(-MAX_OUTPUT)}` : output;
console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix what it found, then finish.\n\n${tail}`,
  }),
);

// Claude Code PreToolUse hook: denies any edit to a .env file (.env, .env.local and
// the like, but not .env.example), since those hold the real secrets.

import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const path =
  input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? "";
const name = basename(path);

if (/^\.env(\..+)?$/.test(name) && name !== ".env.example") {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${name} holds secrets and must not be edited by the agent. Ask the user to change it.`,
      },
    }),
  );
}

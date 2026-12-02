// Claude Code PreToolUse hook for the ui-check subagent: denies a Playwright MCP
// screenshot whose filename would land outside .playwright-mcp/, which git ignores.
// The MCP server resolves the filename against the project folder; with no filename
// it saves into .playwright-mcp/ itself, so that's allowed.

import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const filename = input.tool_input?.filename;
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const screenshotsDir = resolve(projectDir, ".playwright-mcp");

const inside = (path) => {
  const rel = relative(screenshotsDir, path);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
};

if (filename && !inside(resolve(projectDir, filename))) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Screenshots go in .playwright-mcp/, which git ignores. Use a filename such as ".playwright-mcp/pipeline-dark.png", not "${filename}".`,
      },
    }),
  );
}

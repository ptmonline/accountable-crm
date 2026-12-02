// Claude Code PreToolUse hook for the reviewer subagent: allows only Bash commands
// that read. Each command in a pipeline or chain must be on the allowlist below, and
// anything that could write (a `>` redirect, command substitution, `sed -i`,
// `find -delete`, a git command that changes the repo) is denied.

import { readFileSync } from "node:fs";

const READ_COMMANDS = new Set([
  "cat",
  "head",
  "tail",
  "grep",
  "rg",
  "ls",
  "wc",
  "sed",
  "find",
  "sort",
  "uniq",
  "cut",
  "diff",
  "pwd",
  "cd",
  "echo",
  "true",
]);

const GIT_READ_SUBCOMMANDS = new Set([
  "diff",
  "log",
  "show",
  "status",
  "branch",
  "merge-base",
  "rev-parse",
  "ls-files",
  "blame",
  "grep",
  "shortlog",
]);

const GIT_BRANCH_LIST_FLAGS = new Set([
  "--show-current",
  "--list",
  "-a",
  "--all",
  "-r",
  "--remotes",
  "-v",
  "-vv",
  "--verbose",
  "--merged",
  "--no-merged",
]);

const FIND_ACTIONS = new Set([
  "-delete",
  "-exec",
  "-execdir",
  "-ok",
  "-okdir",
  "-fprint",
  "-fprint0",
  "-fprintf",
  "-fls",
]);

// sed -n '20,40p', '5p', '20,$p'.
const SED_PRINT_RANGE = /^(\d+|\$)(,(\d+|\$))?p$/;

// Redirects that write nothing, so they're allowed.
const HARMLESS_REDIRECTS = ["2>&1", "2>/dev/null"];

function isSubstitution(line, i) {
  return line[i] === "`" || (line[i] === "$" && line[i + 1] === "(");
}

// Splits a command line into commands (at |, ||, &&, ; and newlines outside quotes)
// and each command into words. Throws with a reason if the line could write or run
// a hidden command.
function parse(line) {
  const s = { line, i: 0, commands: [[]], word: null, quote: null };
  for (; s.i < line.length; s.i++) {
    if (s.quote) readQuoted(s);
    else readUnquoted(s);
  }
  if (s.quote) throw new Error("an unclosed quote");
  endWord(s);
  return s.commands.filter((words) => words.length > 0);
}

function endWord(s) {
  if (s.word !== null) s.commands.at(-1).push(s.word);
  s.word = null;
}

function readQuoted(s) {
  const c = s.line[s.i];
  if (c === s.quote) s.quote = null;
  else if (s.quote === '"' && isSubstitution(s.line, s.i))
    throw new Error("command substitution");
  else s.word += c;
}

function readUnquoted(s) {
  const c = s.line[s.i];
  if (c === "'" || c === '"') {
    s.quote = c;
    s.word ??= "";
  } else if (c === "\\") {
    s.word = (s.word ?? "") + (s.line[++s.i] ?? "");
  } else if (isSubstitution(s.line, s.i)) {
    throw new Error("command substitution");
  } else if (c === ">") {
    readRedirect(s);
  } else if ("|;&\n".includes(c)) {
    readSeparator(s, c);
  } else if (/\s/.test(c)) {
    endWord(s);
  } else {
    s.word = (s.word ?? "") + c;
  }
}

function readRedirect(s) {
  const harmless = HARMLESS_REDIRECTS.find(
    (r) => s.word === "2" && s.line.startsWith(r.slice(1), s.i),
  );
  if (!harmless) throw new Error("a > redirect, which writes a file");
  s.word = null;
  s.i += harmless.length - 2;
}

function readSeparator(s, c) {
  if (c === "&" && s.line[s.i + 1] !== "&")
    throw new Error("& runs a command in the background");
  endWord(s);
  s.commands.push([]);
  if (s.line[s.i + 1] === c) s.i++;
}

function checkGit(args) {
  const sub = args[0] ?? "";
  if (!GIT_READ_SUBCOMMANDS.has(sub)) return `git ${sub} isn't read-only`;
  if (args.some((a) => a.startsWith("--output")))
    return "git --output writes a file";
  if (
    args.some(
      (a) =>
        a.startsWith("--ext-diff") ||
        a.startsWith("--open-files") ||
        a === "-O",
    )
  )
    return `git ${sub} with that flag runs another program`;
  if (
    sub === "branch" &&
    !args.slice(1).every((a) => GIT_BRANCH_LIST_FLAGS.has(a))
  )
    return "git branch with arguments can create, rename or delete a branch";
  return null;
}

function checkCommand([name, ...args]) {
  if (name === "git") return checkGit(args);
  if (!READ_COMMANDS.has(name)) return `${name} isn't on the read-only list`;
  // sed scripts can write files (w) and run commands (e), so allow only line ranges.
  if (name === "sed" && !(args[0] === "-n" && SED_PRINT_RANGE.test(args[1])))
    return "sed only runs as sed -n '<from>,<to>p' <file>";
  if (name === "rg" && args.some((a) => a.startsWith("--pre")))
    return "rg --pre runs a command";
  if (name === "find" && args.some((a) => FIND_ACTIONS.has(a)))
    return "find can change files or run commands with that action";
  if (
    (name === "sort" || name === "uniq") &&
    args.some((a) => a.startsWith("-o") || a.startsWith("--output"))
  )
    return `${name} -o writes a file`;
  return null;
}

function reasonToDeny(line) {
  try {
    for (const words of parse(line)) {
      const reason = checkCommand(words);
      if (reason) return reason;
    }
    return null;
  } catch (error) {
    return error.message;
  }
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const reason = reasonToDeny(input.tool_input?.command ?? "");

if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `The reviewer only runs commands that read. Denied: ${reason}. Use git diff, log, show and status, grep, cat, head, sed -n and the like, without redirects.`,
      },
    }),
  );
}

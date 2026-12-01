import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// Colors stay in one place, as tokens (the dark-mode intent): no other source file
// may write down a color or switch on the mode by itself.
const SRC = resolve(import.meta.dirname, "..");
const ALLOWED = new Set(["styles/tokens.css", "lib/theme.ts"]);

const COLOR_VALUE = [
  /#[0-9a-f]{3,8}\b/i,
  /\b(rgba?|hsla?)\(/i,
  /^\s*[a-z-]+:\s*(white|black)\b/i,
  /["'](white|black)["']/i,
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(css|ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)
      ? [relative(SRC, path)]
      : [];
  });
}

const files = sourceFiles(SRC).filter((f) => !ALLOWED.has(f));

test("finds the source files to check", () => {
  expect(files.length).toBeGreaterThan(20);
});

test("no source file outside tokens.css writes down a color", () => {
  const offenders = files.flatMap((file) =>
    readFileSync(join(SRC, file), "utf8")
      .split("\n")
      .flatMap((line, i) =>
        COLOR_VALUE.some((pattern) => pattern.test(line))
          ? [`${file}:${i + 1}: ${line.trim()}`]
          : [],
      ),
  );
  expect(offenders).toEqual([]);
});

test("no source file other than tokens.css and theme.ts depends on the mode", () => {
  const offenders = files.filter((file) =>
    readFileSync(join(SRC, file), "utf8").includes("data-theme"),
  );
  expect(offenders).toEqual([]);
});

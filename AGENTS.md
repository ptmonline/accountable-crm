# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product as it stands today, with an index of the area files and of the numbered decisions. Read this first.
- `docs/specs/<area>.md`: the detail of the product, one file per area, such as `docs/specs/deals.md`. After `docs/spec.md`, read only the area files the current change touches.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge.
- `docs/changes/<branch name>/`: one folder per change, named after its branch, holding that change's `intent.md` (why and what) and `plan.md` (how it's built). Read only the current change's folder, the one named after the current branch. Don't read other change folders: they're history, and `docs/spec.md` and the area files already describe what they built.

Before `docs/spec.md`, an area file or a `plan.md` says how existing code looks, what a file holds or what needs to change in it, read that code. On the dark-mode change the spec and plan got existing code wrong three times (the tooltips' colors, a component that needed no change, a token nothing needed).

Update `docs/STATUS.md` when you finish a piece of work. When a change alters the product, update every file it affects in the same change, so the spec keeps describing the product as it stands: the area files in `docs/specs/` whose behavior, look or code the change alters, and `docs/spec.md` when the summary, the scope, the index of areas or the index of decisions changes. A new area gets its own file and a row in the index. A decision keeps its number wherever it lives.

## Checks

Run `npm run check` before you call a piece of work finished, and fix whatever it finds. It runs every check in turn and exits with an error if any failed:

- Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend, the end-to-end tests and the scripts
- `ruff format` and `ruff check` for the backend
- a maximum cyclomatic complexity of 15 per function (ESLint's `complexity`, ruff's `C901`)
- `tsc` for the frontend and `ty` for the backend
- gitleaks over the git history and the files, allowing only the git-ignored `.env` and generated folders (`.gitleaks.toml`)
- `npm test`, which fails if the frontend or backend unit tests cover less than 80% of the code

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting (Prettier, ruff's import sorting and `ruff format`). Fix what the checks find rather than weakening or switching off a rule; if a rule doesn't suit this project, ask the user first. gitleaks is a separate install (`brew install gitleaks`).

## Testing

Run `npm test` before you call a piece of work finished. It runs every test set in turn (Vitest frontend unit tests, pytest backend tests, Playwright end-to-end tests), prints a pass or fail summary for each, and exits with an error if any set failed. Fix failing tests before finishing. `npm run test:frontend`, `npm run test:backend` and `npm run test:e2e` run one set at a time.

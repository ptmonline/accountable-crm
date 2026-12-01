# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder per change, named after its branch, holding that change's `intent.md` (why and what) and `plan.md` (how it's built). Read only the current change's folder, the one named after the current branch. Don't read other change folders: they're history, and `docs/spec.md` already describes what they built.

Update `docs/STATUS.md` when you finish a piece of work. When a change alters the product, update `docs/spec.md` in the same change so it keeps describing the product as it stands.

## Testing

Run `npm test` before you call a piece of work finished. It runs every test set in turn (Vitest frontend unit tests, pytest backend tests, Playwright end-to-end tests), prints a pass or fail summary for each, and exits with an error if any set failed. Fix failing tests before finishing. `npm run test:frontend`, `npm run test:backend` and `npm run test:e2e` run one set at a time.

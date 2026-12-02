This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The libraries chosen in the spec (`docs/specs/architecture.md`):

- **Frontend:**
  - React Router for the pages
  - TanStack Query for loading and saving data
  - TanStack Table for the tables
  - Recharts for the charts
  - dnd-kit for the pipeline board
  - React Hook Form with Zod for forms
  - Radix UI primitives for dialogs, menus, popovers and tooltips
  - date-fns for dates
  - `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono, bundled so the app needs no internet connection
- **Backend:** FastAPI with Pydantic models and SQLAlchemy Core, served by Uvicorn.

In development, the backend runs on port 8000 and the frontend on port 5173, and Vite forwards `/api` requests to the backend. The database file is `data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable can point the backend at another file, which is how the tests get their own.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails, or if the frontend or backend unit tests cover less than 80% of the code
- `npm run check` runs every quality check (formatting, linting, complexity, types, secrets) and then `npm test`; `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Code quality tools:

- **Frontend:** Prettier, ESLint 9 with the recommended rules from `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`, and `tsc`. ESLint's config (`eslint.config.js`) and Prettier sit at the repo root and also cover `e2e/` and `scripts/`. typescript-eslint can't parse with TypeScript 7 yet, so the root has TypeScript 6.0 for ESLint alone; `frontend/` keeps TypeScript 7 for `tsc` and the build.
- **Backend:** ruff (formatter and linter, default rules plus `C901`) and ty for types, as uv dev dependencies.
- **Both:** a cyclomatic complexity limit of 15 per function, and coverage with `@vitest/coverage-v8` and `pytest-cov`.
- **Secrets:** gitleaks, installed separately (`brew install gitleaks`), configured in `.gitleaks.toml`.
- **Git hooks:** lefthook (`lefthook.yml`), installed by `npm install`. The pre-commit hook formats the staged files, then runs lint, types and gitleaks, without the tests.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`), one `check` job on every push: gitleaks first, then `npm run check:quick`, which leaves out the end-to-end tests. They run only in `npm run check` on the developer's computer, so run it before each merge.
- **Coding agent hooks:** in `.claude/settings.json`, running the scripts in `scripts/agent-hooks/`. At the end of a turn, `npm run check:quick` runs and any failure goes back to the agent once; edits to `.env` files are blocked.
- **Coding agent subagents:** in `.claude/agents/`, both on Sonnet. `reviewer` reviews a branch's changes against `docs/REVIEW.md` and reports findings by severity, reading only. `ui-check` opens each page of the running app with the Playwright MCP server (`.mcp.json`), saves screenshots in the git-ignored `.playwright-mcp/`, and reports anything off-brand or broken against the brand skill and `docs/spec.md`. Neither changes code. Each has its own hook in its frontmatter: `readonly-bash.mjs` lets the reviewer run only commands that read, and `screenshots-in-playwright-mcp.mjs` keeps ui-check's screenshots in `.playwright-mcp/`.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running. They also check every page's color contrast with axe (`@axe-core/playwright`).

The tests use a database of their own, so running them never changes your data.

This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL and the psycopg (version 3) driver, and fills it with the sample data when the database has no tables. The tests use SQLite files of their own, so the queries work on both. Changes to the tables are Alembic migrations in `backend/migrations/`, applied by the backend on start.

Sign-in is Supabase Auth with an email and password. The browser signs in with `@supabase/auth-js` and sends the access token with every request; the backend checks it with PyJWT against the project's public signing keys. The browser gets the publishable key from the backend at run time, and nothing needs Supabase's secret or service-role key. The tests sign in through a test sign-in the backend provides itself, which works only with a SQLite database.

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
- **Frontend sign-in:** `@supabase/auth-js`, Supabase's sign-in client on its own, without the rest of `supabase-js`
- **Backend:** FastAPI with Pydantic models and SQLAlchemy Core, served by Uvicorn, with `psycopg[binary]` for Postgres, Alembic for the migrations and PyJWT (with `cryptography`) for checking tokens.

In development, the backend runs on port 8000 and the frontend on port 5173, and Vite forwards `/api` requests to the backend. The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, in a git-ignored `.env` at the repo root (`.env.example` lists them). Node's own `process.loadEnvFile` loads it, in `scripts/run-backend.mjs --env` and `scripts/with-env.mjs`, so there's no dotenv package; the backend itself never reads `.env`. The tests set `DATABASE_URL` to SQLite files of their own and never read `.env`.

The app runs on Render's free plan as one web service, described in `render.yaml`: the backend serves the built frontend (`frontend/dist`) and the API from one address.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, against Supabase, with `.env` loaded
- `npm run dev:test` starts them the way the end-to-end tests do: a SQLite database of its own (`data/dev-test.db`) and the test sign-in, with no `.env` and no internet
- `npm run build` builds the frontend into `frontend/dist`, and `npm start` runs the backend alone serving it, with `.env` loaded, the way Render does
- `npm test` runs all the tests and fails if any test fails, or if the frontend or backend unit tests cover less than 80% of the code
- `npm run check` runs every quality check (formatting, linting, complexity, types, secrets) and then `npm test`; `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data, with `.env` loaded; on Postgres it names the host and asks for `yes` first

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide; leave it as it is apart from its "Running Accountable" section, which covers `.env`, adding users in Supabase and deploying to Render.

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

The tests use databases of their own (SQLite files), sign in through the test sign-in, and never read `.env` or reach Supabase, so running them never changes your data and CI needs no secrets.

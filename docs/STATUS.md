# Status

## Done

- **Intent** (`docs/changes/mvp/intent.md`): finalized after an interview. It now includes the rules for the data (default probability of close by stage, closing dates, required fields, what deleting a record does to linked records), activities linked to a contact, a deal or both, and the size of the sample data.
- **Spec** (`docs/spec.md`): requirements, architecture and design for the MVP, following the brand skill. The ten concerns raised while writing it are settled, listed as decisions at the top. As an experiment, the colors are black, white and yellow only, in place of the brand skill's palette (decision 2). The brand skill itself is unchanged.
- **Mockups** (`docs/mockups/`): three directions for the dashboard and pipeline, each an HTML file with a screenshot beside it: A Ledger, B Signal and C Paper. B (Signal) is chosen, and `docs/spec.md` records it under "Chosen mockup".
- **Plan** (`docs/changes/mvp/plan.md`): the files that change, the build in nine phases (0 to 8), the risks and the tests that prove it. Questioned and revised: it now pins down the tables, API shapes, edge cases and test harness, and lists what was decided against.

- **The MVP build** (all nine phases of `docs/changes/mvp/plan.md`): the backend (FastAPI, SQLAlchemy Core, SQLite), the frontend (React, Vite) with all five sections, the record pages, timelines and the pipeline board, the sample data, and the three commands. Every test in the plan's "Proof" section is written and passes.

- **Docs reorganized for future changes** (1 December 2026): the MVP's intent and plan moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement from the intent, and is the authority; it takes in the choices made during the build and the review fixes listed below. `AGENTS.md` says to read the spec first and only the current change's folder, `docs/changes/<branch name>/`. `docs/REVIEW.md` flags code the spec doesn't describe. No code changed.
- **Quality checks** (1 December 2026, `harness` branch): `npm run check` runs Prettier, ESLint (recommended TypeScript, React Hooks and accessibility rules), `tsc`, `ruff format`, `ruff check`, `ty`, a complexity limit of 15 per function, gitleaks over the history and the files, and `npm test`, which now fails below 80% unit test coverage. `npm run check:quick` leaves out the end-to-end tests; `npm run format` fixes the formatting. Everything the checks found was fixed with no rule weakened or suppressed: the four forms and the organization page split into smaller pieces, the forms focus their first field without `autoFocus`, the pipeline cards declare their button role, typed helpers replace `any`, the e2e console check became an auto fixture, a pre-existing `tsc` error in a test was fixed, and on the backend a shared `insert_row` helper, base classes for the request schemas and a split of the sample data builder. New unit tests for the pages, pipeline, dashboard, timeline and toasts took frontend coverage from 57% to 93% of lines; the backend is at 98%. A new e2e spec checks where focus lands when each form opens. No product behaviour changed, apart from the order of the 422 error list when several fields are invalid.
- **Hooks** (1 December 2026, `harness` branch): a lefthook pre-commit hook (`lefthook.yml`, installed by `npm install` through the `prepare` script) formats the staged files with Prettier and ruff and stages the fixes, then runs ESLint and `ruff check` on the staged files, `tsc` and `ty` when frontend or backend files are staged, and gitleaks on the staged changes. It skips the tests to stay quick (about a second). Claude Code hooks in `.claude/settings.json`: a Stop hook (`scripts/agent-hooks/stop-check.mjs`) runs `npm run check:quick` when the agent finishes a turn and sends any failure back to it, blocking once and then letting it stop; a PreToolUse hook (`scripts/agent-hooks/protect-env.mjs`) denies any Edit or Write to `.env` or `.env.*` other than `.env.example`. It doesn't cover shell commands that write the file.
- **CI** (1 December 2026, `harness` branch): `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks 8.30.1 (checksum verified) and scans the history and the files first, so a leaked secret fails the run straight away. Then it sets up Node from `.nvmrc` and the latest uv (`astral-sh/setup-uv@v10.4.0`), runs `npm ci` and `npm run check:quick`. Since 2 December 2026 (`subagents` branch) CI leaves out the end-to-end tests, which took most of each run's 15 minutes, and no longer uploads the Playwright report; they run only in `npm run check` on the developer's computer, so run it before each merge. It uses no secrets.
- **Spec split by area** (2 December 2026, `multi-user` branch): `docs/spec.md` is now a short summary of the product (problem, product, scope) with an index of the area files and of the twelve decisions. The detail moved, unchanged, into `docs/specs/`: `records.md`, `organizations.md`, `contacts.md`, `deals.md`, `activities.md`, `pipeline.md`, `dashboard.md`, `theme.md`, `design.md`, `platform.md` and `architecture.md`. Each decision keeps its number and sits in the area it belongs to. `AGENTS.md` says to read `docs/spec.md` first, then only the area files the change touches, and to update the files a change affects in the same change. `docs/REVIEW.md`'s spec passes cover the area files, with a new pass for area files and indexes left out of date. The reviewer and ui-check subagents and `docs/TECH_STACK.md` point to the area files. No code changed.
- **Spec for sign-in, search and a user menu** (2 December 2026, `multi-user` branch, Design): `docs/spec.md` and the area files describe the product as it will be once `docs/changes/multi-user/intent.md` is built. New area files `docs/specs/access.md` (sign-in, sessions, users, the user menu, who added and changed each record) and `docs/specs/search.md`. New decisions 13 to 16; decision 12 now starts on System, decision 9 is renamed "Bundled fonts", and decision 8 takes "today" from where the backend runs. Not built yet.
- **Plan for sign-in, search and a user menu** (2 December 2026, `multi-user` branch, Plan): `docs/changes/multi-user/plan.md`, with the files in ten parts that share no file, three phases (sign-in and the database, search, the user menu), twelve risks and the tests that prove it.

## Sign-in, search and a user menu (2 December 2026, branch `multi-user`)

Built to `docs/changes/multi-user/plan.md` by an agent team, one teammate per part, in three phases. The spec and area files describe the result.

**Phase 1: sign-in and the shared database.**

- **Settings and database:** `backend/config.py` reads `DATABASE_URL` (Supabase's `postgresql://` gets the psycopg driver), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ACCOUNTABLE_TEST_SIGN_IN`, and stops naming any missing setting. A `users` table, and `created_by` and `updated_by` on organizations, contacts, deals and activities. Alembic migrations (`backend/migrations/`, starting at `0001_initial.py`) applied in code by `backend/migrate.py` on start; the sample data loads only when the database had no tables. `npm run seed` names the host and asks for `yes` on Postgres, and moves the id sequences past the sample data's ids.
- **Sign-in on the backend:** `backend/auth.py` checks the bearer token on every route except health, the auth config and the test sign-in, against Supabase's public keys (PyJWT), and keeps the app's copy of each user. `backend/test_sign_in.py` gives three made-up users and a signing key made in memory, and refuses to start with a database that isn't SQLite. `GET /api/auth/config` tells the sign-in screen which way to sign in. Any other `/api` address answers 404 only to a signed-in request.
- **Who added it:** every service sets `created_by` and `updated_by` from the signed-in user, including the records a delete or a contact's move changes. Every record the API returns carries both as `{id, name}` or `null`.
- **Sign-in on the frontend:** `@supabase/auth-js`, or the test sign-in, behind one interface (`frontend/src/auth/backends.ts`); the sign-in screen, the session, a 401 showing the sign-in screen with "Your session has ended. Sign in again.", and the token on every request. Record pages and the timeline show "Added by" and "Last changed by", or "Sample data".
- **Serving and deploying:** the backend serves `frontend/dist` and sends `index.html` for the app's own addresses. New commands `npm run dev:test`, `npm run build` and `npm start`; `npm run dev`, `npm start` and `npm run seed` load `.env` with Node's `process.loadEnvFile`, and nothing else reads it. `render.yaml` (free plan, Frankfurt, `TZ` Europe/Madrid, the three settings entered in Render) and `.env.example`.
- **Tests:** the backend tests run on SQLite copies of one migrated template, signed in through the test sign-in. The end-to-end tests sign in as the made-up users, on `data/test.db`, and never read `.env`. `e2e/dashboard.spec.ts` (its API call now sends a token) and `e2e/pipeline.spec.ts` (card names are now read with polling) changed too, though the plan expected them not to.

**Phase 2: search.** `GET /api/search?q=` (`backend/services/search.py`) and the search box in a new top bar (`frontend/src/search/`, `TopBar`), with `e2e/search.spec.ts`.

**Phase 3: the user menu.**

- The initials (`frontend/src/lib/initials.ts`) and their menu (`frontend/src/components/UserMenu.tsx`, Radix's dropdown menu) on the right of the top bar: the name and email, Light, Dark and System as radio items, and "Sign out". Picking a theme closes the menu.
- System is the new default: `lib/theme.ts`, `lib/useTheme.ts` and the inline script in `index.html` follow the device's `prefers-color-scheme`, and anything unknown in storage means System. `ThemeFollower` in `main.tsx` keeps the mode in step with the device on every screen, so with System chosen the sign-in screen follows the device too, checked by a new end-to-end test. The "Dark mode" switch left the sidebar and `ThemeSwitch` is deleted; `tokens.css` didn't change.
- End to end: `theme.spec.ts` rewritten for the menu, sign-out tests in `sign-in.spec.ts`, and contrast checks of the sign-in screen, the search dropdown and the menu in both modes in `look.spec.ts`.
- The `ui-check` subagent (`.claude/agents/ui-check.md`) now expects `npm run dev:test`, signs in as Test User with the password the sign-in screen shows, checks the sign-in screen, the top bar, search and the menu in each mode, and has two more Playwright tools, `browser_type` and `browser_emulate_media` (to try System with the device in dark).
- README's new "Running Accountable" section, and `docs/TECH_STACK.md`, cover `.env`, adding a user and their display name in Supabase, and deploying to Render.

**Tests at the end of the build:** 184 backend (pytest), 182 frontend (Vitest) and 85 end-to-end (Playwright, 15 specs), all passing in `npm run check` on 2 December 2026.

**ui-check** (2 December 2026, against `npm run dev:test`, about 1185px wide): nothing broken. The sign-in screen, the top bar, the user menu, signing out, System following the device and dark mode all match the spec. Four smaller findings are left for a later change, by the user's choice (under "Next").

**Supabase:** the app's first `npm start` against Supabase made the database: migration 0001, the sample data, and the id sequences moved past the sample data's ids, checked read-only.

**Independent review** (`docs/INDEPENDENT_REVIEW.md`, 2 December 2026): a read of the branch for code quality and readability. One bug: the search dropdown can show the previous query's rows while the box already holds the next query, because `keepPreviousData` is treated as the results for the settled text. The session updater and the search box's derived flags are the two places that are hardest to read. Five smaller notes (the theme rule written twice, the user-row memo, and three small ones). Fixed from it: each search answer now carries the text it answers, so the keyboard opens only results for the text in the box (with a test); the user-row memo is kept per engine, so a database replaced at the same address gets its rows again (with a test); and the search box's derived values have a name (`useResults`). The options' Enter handler stays, with a comment: the accessibility lint rule asks for it. Left as they are: the theme rule in `index.html` (it has to run before React), the double clear of the sign-in error (the first hides the old message while the request runs), the session updater's shape, and the prefix sort.

**Still to do by hand:** signing in as the real user with a display name, the rest of the checks against Supabase in the plan's Proof (a record added straight after a seed), and the first deploy to Render, including whether Render offers Python 3.12.16.

## How to run it

Needs Node 24 or later (`.nvmrc` says 26) and [uv](https://docs.astral.sh/uv/). Google Chrome is needed for the end-to-end tests.

| Command | Does |
|---|---|
| `npm install` | Installs the frontend and test tools. `uv` installs the Python side by itself on first use. |
| `npm run dev` | Starts the backend on port 8000 and the frontend on port 5173, against Supabase, with the settings in `.env` (see `.env.example` and the README's "Running Accountable"). Open http://localhost:5173 and sign in. The first start on an empty database makes the tables and the sample data. |
| `npm run dev:test` | The same ports, with no Supabase and no `.env`: `data/dev-test.db` with the sample data, and the test sign-in, whose users and password show on the sign-in screen. |
| `npm run seed` | Resets the database to the sample data, with `.env` loaded. On Postgres it names the host and asks for `yes`. Works while the app is running; refresh the page afterwards. |
| `npm run build`, `npm start` | Builds the frontend into `frontend/dist`, then runs the backend alone on port 8000 serving it, with `.env` loaded, the way Render does. |
| `npm test` | Runs the Vitest, pytest and Playwright tests in turn (`scripts/run-tests.mjs`). It runs every set even when an earlier one fails, prints a pass or fail summary, and exits with an error if any set failed. The end-to-end tests start their own servers (ports 8001 and 5174) on `data/test.db`, with the test sign-in and today fixed at 27 November 2026, so they never touch your data or Supabase and can run while `npm run dev` is running. |

| `npm run check` | Runs every quality check, then `npm test`, and prints a pass or fail summary (`scripts/run-checks.mjs`). Needs [gitleaks](https://github.com/gitleaks/gitleaks) (`brew install gitleaks`). |
| `npm run check:quick` | The same checks without the end-to-end tests. |
| `npm run format` | Fixes the formatting: Prettier for the frontend, e2e tests and scripts, ruff for the backend. |

`npm run test:frontend`, `npm run test:backend` and `npm run test:e2e` run one set at a time.

## Tests

The counts below are from the MVP. After the `multi-user` branch there are 184 backend, 182 frontend and 85 end-to-end tests (see that section above).

- **Backend (pytest, `backend/tests/`):** 82 tests (98% coverage) for the stage rules, positions (including 60 drops into one gap), every delete rule, timelines, every endpoint's success and error cases, every dashboard figure against known data, the sample data and persistence.
- **Frontend (Vitest, beside the code):** 101 tests (93% line coverage) for formatting, stages, the greeting, the table, the deal, contact and activity forms, the delete dialog, the board's moves and totals, follow-ups, the timeline and the dashboard pieces.
- **End to end (Playwright with Chrome, `e2e/`):** 41 tests, one spec per success criterion. Every test fails on a console error or a request to another host. Axe finds no contrast failures on any page, form or dialog. `look.spec.ts` saves screenshots of the dashboard and pipeline to `test-results/screenshots/` for comparison with mockup B.

The dashboard and pipeline were compared with mockup B, and the app was walked through in Chrome: every section, adding, editing and deleting each record, logging and editing activities, dragging cards with the mouse and the keyboard, and marking follow-ups done. The console stayed clean.

## Choices made during the build

These are the details the build settled where the plan left room. The product-facing ones are now in `docs/spec.md`:

- **Close date in the same save as Won or Lost:** a close date typed in the same save wins, like the probability in decision 5. The edit form sends only the fields that changed.
- **The funnel's Won band** counts deals won in the past 12 months, like the headline figure.
- **Sample data:** 14 won deals (some months have two, so the bar chart isn't flat) and 3 lost, 13 open with 4 late.
- **The end-to-end setup reseeds `data/test.db` in place** instead of deleting it first. The test backend can already have the file open when global setup runs, and deleting it under the server broke every write. This is the same reason the reset never deletes the file.
- **Vite 8 refuses a second dev server** for the same project, so the end-to-end frontend runs with `--bypass-lock`.
- **The pipeline's drop target** is the column under the pointer, including the empty space below its cards. Without that, a card dropped below the last card could land in a neighbouring column.
- **Keyboard dragging:** space picks up a card, each arrow press moves it to the next drop target (the first press right sometimes stays in the card's own column), and space drops it. Enter opens the deal.

## Review of the MVP branch (30 November 2026)

The `mvp` branch was reviewed against `main` with `docs/REVIEW.md` (style nits left out). Every finding is fixed:

| Finding | Severity | Fix |
|---|---|---|
| A deal created as Won or Lost with no close date kept no close date, so the dashboard left it out of revenue won, the win rate, the charts and the funnel (criterion 6). | Important | A new deal in Won or Lost with no close date now closes today, as a move to those stages does (`backend/services/deals.py`). Test in `test_api_deals.py`. |
| Moving a contact to another organization (or to none) left them as main contact on deals at their old organization, breaking decision 6. Editing such a deal later silently cleared the main contact. | Important | Moving a contact now clears them as main contact on deals at any other organization (`backend/services/contacts.py`), and the contact form says so when the organization changes. Tests in `test_api_contacts.py` and `ContactForm.test.tsx`. |
| `.mcp.json` ran `@playwright/mcp@latest`, so whatever was published last would run. | Nit | Pinned to `@playwright/mcp@0.0.86`. |

## Dark mode (1 December 2026, branch `dark-mode`)

Done to `docs/changes/dark-mode/plan.md`. A "Dark mode" switch at the foot of the sidebar turns the whole app dark, and the choice is kept in the browser. Light mode is unchanged apart from the switch: a pixel comparison of every page, form, dialog, row hover and toast showed no difference, with zero tolerance. Every color now lives in `frontend/src/styles/tokens.css`, and a unit test fails on a color written anywhere else. Axe finds no contrast failures on any page in either mode. Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

## Review of the dark-mode branch (1 December 2026)

The `dark-mode` branch was reviewed against `main` with `docs/REVIEW.md` (style left out). No Important findings. Every finding is fixed:

| Finding | Fix |
|---|---|
| `docs/spec.md` didn't say that the browser's own controls (date picker, drop-down lists, checkboxes, scrollbars) turn dark in dark mode. | A line in "Light and dark mode". |
| `readTheme()` in `frontend/src/lib/theme.ts` was only called by its tests. The inline script in `index.html` is what reads the saved mode. | Removed with its tests. A unit test pins the storage key the script reads, and an end-to-end test checks that an unknown stored value opens in light mode. |
| The stage and badge unit tests checked exact token names, and a toast test found the toast through its parent element. | The stage test checks that every stage has a color of its own, and the toast is found inside the toast area. |
| Two comments and the `lateOnDark` name said late cards are black, which is only true in light mode. | Reworded, and renamed to `lateOnCard`. |

**Harness changes** (`docs/IMPROVE.md`):

- `AGENTS.md`: read existing code before the spec or a plan describes it. The spec and plan got it wrong three times on this change.
- `docs/REVIEW.md`: flag tests that pin exact colors, token names or page structure (two changes in a row), code that only tests call, and comments made untrue.
- `docs/IMPROVE.md`: names where to look for what went wrong, and adds this section to every review.
- Suggested for `docs/STANDARDS.md`, for the person to decide: "Test what the user gets (contrast, a distinct color per stage, roles and names), not exact color values or token names."

**Subagents** (`.claude/agents/`): `reviewer` (read-only review against `docs/REVIEW.md`) and `ui-check` (browser check of every page with the Playwright MCP server), both on Sonnet. Hooks in `scripts/agent-hooks/` limit the reviewer's Bash to commands that read and keep ui-check's screenshots in `.playwright-mcp/`. Nothing stops ui-check clicking a button that changes data; only its instructions cover that.

## Known limits

- The deals table's columns are tight at 1280px wide; below that, the page scrolls sideways, as the spec allows.
- A toast at the bottom right can briefly cover the last row's actions button. It goes after 6 seconds or when dismissed.
- The pipeline's mouse-drag e2e test failed once in several full runs while the fixes were made, and passed on every run after. Watch it for flakiness.
- pytest shows one deprecation warning from Starlette about `httpx`. It's harmless; the plan names `httpx`, so it's kept.

- In dark mode a few fills only just stand apart from what's around them: black panels on the dark grey page (about 1.4:1), the Lost column header, Cancel buttons, and the actions menu, which is the same black as the table under it. Words and icons carry the meaning, as decision 2 asks, but they're worth a look.
- There's no `script.py.mako` in `backend/migrations/`, so `alembic revision` can't make the next migration file; write it by hand from `0001_initial.py`.
- The frontend's dashboard type doesn't declare the `created_by` and `updated_by` the dashboard's activity items now carry. Nothing shows them yet.
- An old `data/accountable.db` or `data/test.db`, made before the migrations, stops the app with a message saying to delete it.
- The dark mode switch's screen reader announcement was checked through its role and state in the tests, not with VoiceOver by hand.

## Next

- Sign in against Supabase as the real user with a display name, finish the checks by hand, then merge `multi-user` and deploy to Render.
- ui-check's findings from the `multi-user` branch, for a later change:
  1. Dashboard, "Deals won by month": the month labels run together at narrow widths.
  2. Contacts and Deals lists: below 1280px the table runs past its panel instead of the panel scrolling with it.
  3. Record pages: a long email breaks mid-word, and "US$ 110,000" wraps in the details panel.
  4. Search in dark mode: the highlighted result's `yellow-50` (dark value `#2E2708`) is hard to see on black. It needs a lighter token, in the spec (`design.md`) and in `SearchBox.module.css`.

## Ideas for later

- The sidebar menu takes too much room; make it narrower.
- Let people close the sidebar menu so it shows only the icons, and open it again.

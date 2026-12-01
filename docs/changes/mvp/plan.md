# Plan: building the Accountable MVP

This plan builds what `docs/changes/mvp/intent.md` asks for and `docs/spec.md` describes, on the stack in `docs/TECH_STACK.md`. The repo has no app code yet, so almost every file is new. The look follows the chosen mockup, `docs/mockups/mockup-b-signal.html`.

Every phase ends with `npm test` passing. Once Phase 0 is done, `npm run dev` must also start the app at the end of each phase.

## Files that change

### Repo root

| File | Change |
|---|---|
| `package.json` | New. npm workspace with `frontend/`. The scripts `dev`, `test`, `seed`, plus `test:frontend`, `test:backend` and `test:e2e`, which `test` runs in turn. `engines.node` set to `>=24`. Dev dependencies `concurrently` and `@playwright/test`, plus `@axe-core/playwright`. |
| `package-lock.json` | New, from `npm install`. |
| `.nvmrc` | New: `26`, so `nvm use` picks the right Node. |
| `pyproject.toml`, `uv.lock` | New. Python 3.12. Dependencies: FastAPI, Uvicorn, SQLAlchemy, Pydantic. Dev dependencies: pytest and httpx. |
| `playwright.config.ts` | New. Uses the installed Chrome (`channel: "chrome"`). Starts its own backend and frontend on test ports, pointed at the test database. |
| `.gitignore` | Add `data/`. |
| `scripts/run-backend.mjs` | New. Starts Uvicorn through `uv run` with the right port and environment, the same way on Mac, Linux and Windows. |

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `__init__.py` | Package marker |
| `main.py` | The FastAPI app. Registers the routers, and on start-up creates the tables and fills in the sample data when the database is new. |
| `config.py` | Reads `ACCOUNTABLE_DB` (default `data/accountable.db`) and `ACCOUNTABLE_TODAY`, which fixes "today" for the tests. |
| `clock.py` | `today()` and `now()`, used everywhere "today" matters, so the tests can fix the date. |
| `db.py` | The engine, foreign keys turned on for SQLite, and the SQLAlchemy Core tables: `organizations`, `contacts`, `deals`, `activities`, `stage_changes`. Also `create_all`, plus a transaction helper. |
| `schemas.py` | Pydantic models for requests and responses. Their validation gives the field-level 422 errors. |
| `rules.py` | The stage constants and usual probabilities. Also `is_late` and expected revenue, rounded per deal to whole dollars and then summed. |
| `services/organizations.py`, `services/contacts.py`, `services/deals.py`, `services/activities.py` | Create, read, update and delete for each record, with list queries that include the counts and joined names the tables show. |
| `services/stages.py` | Changing a stage: the probability rule (decision 5), the close date on Won or Lost, and writing the stage-change entry. Used by both the edit form and the board. |
| `services/positions.py` | Fractional positions between two neighbouring cards, and renumbering a column when a gap gets too small. |
| `services/deletes.py` | The delete-impact counts and the delete rules for organizations, contacts and deals, each in one transaction. |
| `services/timeline.py` | Merges activities and stage changes for a contact or a deal, newest first. |
| `services/dashboard.py` | Every dashboard figure: the revenue and deal counts by month, the funnel, the pipeline by stage, follow-ups and recent activity. |
| `routers/organizations.py`, `routers/contacts.py`, `routers/deals.py`, `routers/activities.py`, `routers/pipeline.py`, `routers/dashboard.py` | The endpoints listed in the spec's Architecture section. |
| `sample_data.py` | The fixed sample data, with dates as offsets from today. |
| `seed.py` | `python -m backend.seed`: wipes the database and loads the sample data. `npm run seed` runs it. |

### Backend tests (`backend/tests/`)

`conftest.py`, which gives each test a fresh temporary database, a fixed date and a TestClient. Then one test file for each area listed under "Proof".

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `package.json` | React, React Router, TanStack Query and TanStack Table, Recharts, dnd-kit, React Hook Form with Zod, Radix UI primitives, date-fns, and the three `@fontsource` fonts. Dev: Vite, TypeScript, Vitest, Testing Library and jsdom. |
| `vite.config.ts` | `/api` forwarded to the backend, and the Vitest setup |
| `tsconfig.json`, `index.html` | Standard Vite and React set-up |
| `src/main.tsx`, `src/App.tsx` | Fonts, providers (Query, Router, Toast) and the routes |
| `src/styles/tokens.css`, `src/styles/global.css` | The spec's color, type, radius and spacing tokens, and the base styles |
| `src/api/client.ts`, `src/api/types.ts`, `src/api/hooks.ts` | The fetch wrapper with error handling, the response types, and the TanStack Query hooks with their cache refreshes |
| `src/lib/format.ts` | Money (`US$ 48,500`, `US$ 1.2M`) and dates (`12 Mar 2026`, `12 Mar 2026, 14:30`) |
| `src/lib/stages.ts` | The stage order, usual probabilities, colors, and expected revenue. Used for instant totals on the board. |
| `src/lib/greeting.ts` | Good morning, afternoon or evening |
| `src/components/` | `Sidebar`, `PageHeader`, `DataTable` (search, sort, row actions, row count, empty state), `SidePanel`, `ConfirmDelete`, `StageBadge`, `StatusBadge`, `LateBadge`, `Toast`, `Timeline`, `ActivityForm`, `OrganizationForm`, `ContactForm` and `DealForm` |
| `src/pages/` | `DashboardPage`, `OrganizationsPage`, `OrganizationPage`, `ContactsPage`, `ContactPage`, `DealsPage`, `DealPage` and `PipelinePage` |
| `src/dashboard/` | `HeroPanel` (the black panel with the revenue line chart and figures), `DealsWonBars`, `Funnel`, `PipelineByStage`, `FollowUps` and `RecentActivity` |
| `src/pipeline/` | `Board` (dnd-kit context, optimistic moves), `Column` and `DealCard` |
| `src/test/setup.ts` | Testing Library set-up, plus a ResizeObserver stand-in for Recharts in jsdom |
| `src/**/*.test.ts(x)` | Unit tests next to the code they test |

### End-to-end tests (`e2e/`)

| File | Purpose |
|---|---|
| `global-setup.ts` | Deletes and reseeds `data/test.db` before the run |
| `fixtures.ts` | A test fixture that fails the test on any console error, plus an axe contrast helper |
| `helpers.ts` | Reseeding between files, and dragging a card with the mouse and with the keyboard |
| `*.spec.ts` | One file per success criterion, listed under "Proof" |

### Docs

- `docs/STATUS.md`: what's done after each phase. At the end, how to run, seed and test the app.
- `docs/spec.md`: changed only if the build finds a gap. Any change is listed in STATUS.

## Order of work

### Build contracts

These are the details every phase relies on. Where the spec is silent, this section decides.

#### Layout, ports and settings

- **Python package:** `backend` is a package at the repo root, run as `uv run uvicorn backend.main:app`. `pyproject.toml` sets pytest's `testpaths = ["backend/tests"]`.
- **Styles:** plain CSS with CSS Modules (`*.module.css`) and the tokens as CSS custom properties in `tokens.css`. No CSS framework.
- **Ports:** dev uses backend 8000 and frontend 5173. The end-to-end tests use backend 8001 and frontend 5174.
- **Settings:** each one is read from an environment variable. `scripts/run-backend.mjs` and `playwright.config.ts` set them, never the shell.

| Setting | Read by | Default | Tests set it to |
|---|---|---|---|
| `ACCOUNTABLE_DB` | backend | `data/accountable.db` | `data/test.db` (e2e), a temporary file (pytest) |
| `ACCOUNTABLE_TODAY` | backend | the computer's local date | `2026-11-27` |
| `ACCOUNTABLE_PORT` | `run-backend.mjs` | `8000` | `8001` |
| `ACCOUNTABLE_API_URL` | `vite.config.ts` proxy | `http://127.0.0.1:8000` | `http://127.0.0.1:8001` |

- **The `data/` folder** is created by the backend if it's missing.

#### Database tables (SQLAlchemy Core)

All ids are integer primary keys. `created_at` and `updated_at` are ISO date-times in local time.

| Table | Columns |
|---|---|
| `organizations` | `id`, `name` (not null), `website`, `industry`, `notes`, `created_at`, `updated_at` |
| `contacts` | `id`, `name` (not null), `email`, `phone`, `job_title`, `organization_id` (FK, null allowed), `status` (`lead`, `qualified` or `customer`, not null, default `lead`), timestamps |
| `deals` | `id`, `name` (not null), `organization_id` (FK, not null), `main_contact_id` (FK, null allowed), `stage` (not null), `value` (integer ≥ 0), `probability` (integer 0–100), `close_date` (date, null allowed), `position` (float, not null), timestamps |
| `activities` | `id`, `type` (`note`, `call` or `email`), `contact_id` (FK, null allowed), `deal_id` (FK, null allowed), with a check that at least one is set. `description` (not null), `occurred_at` (date-time), `follow_up_date` (date, null allowed), `done` (boolean, default false), timestamps |
| `stage_changes` | `id`, `deal_id` (FK, not null), `from_stage`, `to_stage`, `changed_at` |

Indexes go on every foreign key and on `deals (stage, position)`. Nothing cascades in SQL.

#### API shapes

- **JSON:** field names are `snake_case`. Dates are `YYYY-MM-DD`, and date-times are `YYYY-MM-DDTHH:MM:SS`.
- **Errors:**
  - Validation errors are `422 {"errors": [{"field": "name", "message": "Enter a name"}]}`.
  - A missing record is `404 {"errors": [{"field": null, "message": "Deal not found"}]}`.
  - The frontend shows field errors under the field, and any other error in a toast.
- **Lists:**
  - `GET /api/deals` returns each deal with `organization_name`, `main_contact_name`, `expected_revenue` and `is_late`.
  - `GET /api/organizations` returns `contact_count`, `open_deal_count` and `open_pipeline_value`.
  - `GET /api/contacts` returns `organization_name`.
- **Updates:** `PATCH` takes only the fields that change. Updating a deal reads the presence of `probability` in the body for decision 5.
- **Delete impact:** `GET .../delete-impact` returns one of these shapes:
  - for an organization: `{"contacts_kept": 4, "deals_deleted": 3, "activities_deleted": 11, "activities_kept": 2}`
  - for a contact: `{"deals_kept": 2, "activities_deleted": 5, "activities_kept": 3}`
  - for a deal: `{"activities_deleted": 4, "activities_kept": 1, "stage_changes_deleted": 3}`

  The dialog words the counts and leaves out any line whose count is zero.
- **Moving a card:**
  - `POST /api/deals/{id}/move` takes `{"stage": "Proposal", "before_id": 12, "after_id": 7}`, where either id may be null. It returns the updated deal.
  - The new position is halfway between the two neighbours. With no neighbour above, it's the top card's position minus 1024; with none below, the bottom card's plus 1024; in an empty column, 1024.
  - If the gap ends up under 0.001, the column is renumbered as 1024, 2048, and so on, before the move is saved.
- **Pipeline:** `GET /api/pipeline` returns:
  - `{"today": ..., "board": {count, value, expected}, "columns": [{"stage", "count", "value", "expected", "deals": [...]}]}`
  - the columns in stage order, and the deals in position order
- **Timelines:** `GET .../timeline` returns `[{"kind": "activity" | "stage_change", "at": ..., ...}]`, newest first. Ties are broken by id, newest first.
- **Dashboard:** `GET /api/dashboard` returns:
  - `today`
  - `headline`, with these figures: `revenue_12m`, `revenue_this_month`, `revenue_last_month`, `change_pct` (null when last month was 0), `open_value`, `open_count`, `open_expected`, `win_rate_pct` (null when nothing closed), `won_12m`, `lost_12m`
  - `revenue_by_month` and `won_count_by_month`: 12 items each, oldest first, `{"month": "2026-11", ...}`
  - `funnel`
  - `pipeline_by_stage`
  - `follow_ups`: `{"overdue": [...], "coming_up": [...]}`
  - `recent_activity`: 10 items

#### Behaviour the spec leaves open

- **New deals:**
  - A new deal writes no stage-change entry. Creating a deal isn't a move.
  - It starts with its stage's usual probability unless one is typed.
  - It goes to the bottom of its stage's column, whether it's added from the board or a form.
- **Stage changed in the edit form:** the deal goes to the bottom of its new column.
- **Moving within a column:** the stage, probability and close date stay as they are, and no stage-change entry is written.
- **Saving with no stage change** writes no stage-change entry, even if other fields changed.
- **The 12 months** are the current calendar month and the 11 before it. "This month" is the calendar month of `today`.
- **Win rate:** when nothing closed in 12 months, it shows "No closed deals yet".
- **Change from last month:** when last month was 0, it shows "Up from US$ 0" instead of a percentage.
- **Follow-ups:**
  - Overdue means `follow_up_date < today` and not done.
  - Coming up means from `today` to `today + 14 days` and not done.
  - Each group is sorted by date, oldest first.
- **Searching a table** matches what's on screen, including joined names (organization, main contact). On Contacts, the status filter and the search work together.
- **Refreshing data:** after any change, the frontend refreshes every cached list and detail that could show it, such as deals, the pipeline, the dashboard, and the record and timeline involved. The dashboard always refetches when it's opened.
- **The reset** (`seed.py`) empties every table in place and refills it in one transaction. It never deletes the database file, so it works while the app is running and on Windows, where an open file can't be deleted. The open page shows the reset data on its next refresh.

#### End-to-end harness

- **Servers:** `playwright.config.ts` starts two `webServer` entries:
  - `node scripts/run-backend.mjs`, with the test settings
  - `npm run dev --workspace frontend -- --port 5174 --strictPort`, with `ACCOUNTABLE_API_URL` pointing at port 8001

  `reuseExistingServer` is false.
- **One worker.** The tests share `data/test.db`, so they run in a single worker.
- **Fresh data.** `global-setup.ts` reseeds the test database before the run, and each spec file reseeds it again in `beforeAll`, by running `uv run python -m backend.seed` with `ACCOUNTABLE_DB=data/test.db`.
- **Restart test.** `persistence.spec.ts` starts a second backend of its own on port 8002, using a copy of the test database. It makes a change, stops that backend, starts it again and checks the change is still there.
- **No outside requests.** Every page blocks requests to hosts other than 127.0.0.1 and localhost, and a blocked request fails the test.

### Phase 0: Prerequisites and skeleton

1. **Check the tools.** This machine has Node 22 active and no `uv`. Before anything else, the student:
   - installs and selects Node 24 or later (`nvm install 26`, then `nvm use 26`)
   - installs uv (`brew install uv`, or the installer from astral.sh)

   Google Chrome is already installed.
2. **Set up the backend.** Root `package.json` with the workspace, `.nvmrc`, `pyproject.toml`, and `uv sync`.
3. **Make a backend that answers.** A FastAPI app with `GET /api/health`, and `scripts/run-backend.mjs`.
4. **Make a frontend that answers.** A Vite React app showing an empty page that calls `/api/health`.
5. **Add the three commands.**
   - `npm run dev` runs both with `concurrently`.
   - `npm test` runs a single smoke test in each of Vitest, pytest and Playwright.
   - `npm run seed` is a placeholder until Phase 3.

**Done when:**
- `npm install` works
- `npm run dev` shows the page at http://localhost:5173
- `npm test` passes with the three smoke tests

### Phase 1: Backend data and rules

1. **Database and clock.** Write `config.py`, `clock.py` and `db.py` with all five tables. Foreign keys are on, but nothing cascades by itself: the delete rules live in the service.
2. **Stage rules.** Write `rules.py` and `services/stages.py`.
3. **Positions.** Write `services/positions.py`.
4. **Delete rules.** Write `services/deletes.py`.
5. **Timeline.** Write `services/timeline.py`.

**Done when:** the pytest tests for rules, stages, positions, deletes and timeline pass, against a temporary database.

### Phase 2: Backend API

1. **Schemas and validation.** Pydantic schemas, and 422 errors in a `{field, message}` shape the forms can show.
2. **Record routers.** Organizations, contacts, deals and activities: list, get, create, update, delete and delete-impact. Updating a deal goes through `services/stages.py`.
3. **Pipeline routers.** `GET /api/pipeline` and `POST /api/deals/{id}/move`.
4. **Dashboard router.** `GET /api/dashboard`, including `today` so the frontend never works out the date for itself.
5. **Late flag.** List and detail responses for deals include `is_late`, worked out by the backend.

**Done when:** the API tests pass for every endpoint, the success and error cases.

### Phase 3: Sample data and seeding

1. **Sample data.** Write `sample_data.py` to the spec: about 12 organizations, 40 contacts, 30 deals, 80 activities and the matching stage changes. Dates are offsets from `clock.today()`.
2. **Seed command.** Write `seed.py`, and seed on start-up when the database is new.
3. **Hook it up.** `npm run seed` now calls `seed.py`.

**Done when:**
- the sample-data tests pass (counts, every stage and status, late deals, overdue and upcoming follow-ups, a won deal in each of the past 12 months)
- `npm run seed` resets the data

### Phase 4: Frontend foundation

1. **Look.** The design tokens and global styles, and the fonts through `@fontsource`.
2. **Layout and routes.** The `Sidebar` (black, with the current page in yellow on a tint), `PageHeader` and the routes for every page.
3. **Data and formatting.** The API client, types and query hooks, `format.ts` and `stages.ts`.
4. **Shared pieces.** `Toast`, `SidePanel`, `ConfirmDelete` and the badges.

**Done when:**
- every route opens on a page that shows its title
- the Vitest tests for formatting, stages and the badges pass

### Phase 5: Tables, forms and record pages

1. **Shared table.** `DataTable`, built on TanStack Table: search across every text column, sorting by heading (ascending, then descending, then off), row actions, a row count and an empty state.
2. **The three tables, with their forms.**
   - **Organizations:** the table and `OrganizationForm`, with industry suggestions.
   - **Contacts:** the table with status chips and counts, and `ContactForm`.
   - **Deals:** the table with the "Late" badge, and `DealForm`:
     - the main-contact picker lists only the chosen organization's contacts
     - the probability is sent only when the user changed it (decision 5)
3. **Deleting.** `ConfirmDelete` loads the delete-impact counts and words them as the spec shows.
4. **Record pages.** The organization, contact and deal pages, with their linked records.
5. **Timeline.** `Timeline` and `ActivityForm`:
   - logging, editing and deleting activities, and marking them done
   - stage-change entries with no edit or delete

**Done when:** the Vitest tests for tables and forms pass, and adding, editing and deleting each record works by hand in `npm run dev`.

### Phase 6: Pipeline board

1. **Board and columns.** `Board`, `Column` and `DealCard` with dnd-kit: sortable within columns and across them, with keyboard dragging.
2. **Optimistic moves.** The card moves and every total updates at once. Then `POST /move` saves it, and if the save fails, the card goes back and a toast says so.
3. **Totals.** The black summary strip, plus column headers filled with their stage colors and their totals.
4. **Cards.** Late cards turn black. "Add deal" in each open column opens `DealForm` at that stage, and the new card goes to the bottom of the column.

**Done when:**
- the Vitest tests for the board's totals and moves pass
- dragging works by hand, and a card stays where it was dropped after a refresh

### Phase 7: Dashboard

1. **Hero panel.** `HeroPanel`: the 12-month revenue total, this month and its change, the yellow-on-black line chart, and the three stacked figures.
2. **Charts.** `DealsWonBars`, `Funnel` and `PipelineByStage`, with each stage's expected revenue kept in the legend.
3. **Lists.** `FollowUps` in the yellow panel, with Overdue and Coming up, and marking a follow-up done. Then `RecentActivity`.
4. **Header.** The greeting, with no name, and the line "date · N follow-ups overdue".

**Done when:**
- the Vitest tests for the dashboard pieces pass
- the dashboard's figures match the API's for the sample data

### Phase 8: End-to-end tests, checks and finish

1. **End-to-end tests.** Write every spec in `e2e/` listed under "Proof".
2. **Compare with the mockup.** Take screenshots of the running dashboard and pipeline with Playwright, compare them with `docs/mockups/mockup-b-signal.png`, and fix the differences that matter.
3. **Walk through it.** Use the app end to end in Chrome the way a salesperson would. Use every section and every action, check every screen by eye, and keep the console clean.
4. **Record it.** Update `docs/STATUS.md` with how to run, seed and test the app, and what's done.

**Done when:**
- `npm test` passes in full
- the walkthrough finds nothing broken
- STATUS is up to date

## Risks

| Risk | What could go wrong | How the plan handles it |
|---|---|---|
| **Tools on this machine** | Node 22 is active, and the stack needs 24 or later. uv isn't installed. | Phase 0 starts with both. `.nvmrc` and `engines` make the version visible. |
| **Drag and drop**, the riskiest step | Moving cards both within and across columns is the hardest part of dnd-kit. Getting the drop index right, the optimistic update and the rollback all need care. Playwright drags on dnd-kit can be flaky, because the pointer sensor needs several small mouse moves. | One `Board` component owns the order. The backend gets the ids of the neighbouring cards, never an index. The end-to-end tests drag with small mouse steps, and one test also drags with the keyboard. Unit tests cover the move logic apart from the screen. |
| **Card positions** | Fractional positions run out of precision after many drops between the same two cards. | `services/positions.py` renumbers a column when the gap falls below a threshold. A unit test drops 60 times into the same gap. |
| **"Today" and time zones** | If the backend and the browser disagree about today, "late", "overdue" and the sample data's dates go wrong around midnight or in tests. | Only the backend works out today, "late" and "overdue". The dashboard response carries `today`. `ACCOUNTABLE_TODAY` fixes the date in the backend tests and the end-to-end tests. |
| **Decision 5** (probability on save) | If the form always sends the probability, a stage change made in the form never takes the stage's usual probability. | The form sends `probability` only when that field is dirty. There's a unit test on the form and one on the backend. |
| **Delete rules** | An activity linked to both a contact and a deal must survive when only one of them is deleted. Cascading deletes in SQL would get this wrong. | No `ON DELETE CASCADE`. `services/deletes.py` applies each rule in one transaction, and each case has a pytest. |
| **Expected revenue rounding** | The board's instant totals and the backend's totals could differ by a dollar. | One rule on both sides: round each deal to whole dollars, then sum. The same tests run in pytest and Vitest. |
| **Mac, Linux and Windows** | Shell syntax in npm scripts (`&&` with environment variables, `rm -rf`) breaks on Windows. | Scripts call Node or Python files that set environment variables and paths themselves. There's no shell-specific syntax. |
| **Tests touching real data** | The end-to-end tests could hit the dev server or `data/accountable.db`. | The tests use ports 8001 and 5174 and `data/test.db`. `reuseExistingServer` is off. |
| **Recharts in Vitest** | jsdom has no layout or ResizeObserver, so charts render empty or crash. | A ResizeObserver stand-in in `setup.ts`. Unit tests check the data that goes into the charts, and the end-to-end tests check the charts on screen. |
| **Contrast with yellow** | Yellow on white fails contrast. A stray yellow label, or chart text, would fail axe. | The tokens follow decision 2. Axe runs on every page in the end-to-end tests. |
| **Fonts offline** | Google Fonts would fail with no connection. | `@fontsource` packages bundle the fonts. The end-to-end tests block requests to outside hosts. |
| **Reset while the app runs** | Deleting the database file to reset it fails on Windows while the server has it open, and leaves a running server pointing at a deleted file elsewhere. | The reset empties the tables in place, in one transaction (see "Behaviour the spec leaves open"). `test_sample_data.py` reseeds while a connection is open. |
| **Shared test database** | Tests running in parallel, or in an unexpected order, change each other's data and fail at random. | One worker, a reseed before each spec file, and each test makes its own records where it can. |
| **Division by zero on the dashboard** | The win rate and the change from last month divide by counts that can be 0. | The API returns null in those cases, and the dashboard shows the wording in "Behaviour the spec leaves open". There's a test for each. |
| **Scope** | A large build in one session can run out of time or usage part way through. | The phases are independent, and each leaves the app working and `npm test` green. A later session can carry on from `docs/STATUS.md`. |

### What this could break

The repo holds the course's own files: `README.md`, `course/`, `community_contributions/` and `assets/`. The build adds files beside them and changes only `.gitignore` (adding `data/`) and `docs/STATUS.md`. It doesn't touch `README.md`, `AGENTS.md` or anything in `course/`. The root `package.json` and `pyproject.toml` are new, so nothing already there depends on them.

### Decided against

| Option | Why not |
|---|---|
| Alembic migrations | The MVP's schema is created once with `create_all`. Changing it during the MVP means running the reset. Migrations come with Supabase later. |
| The SQLAlchemy ORM or raw SQL | The stack asks for SQLAlchemy Core with no raw SQL. |
| `ON DELETE CASCADE` | It can't express "keep the activity if it's also linked to the other record". |
| Saving a card's place as a list index | Every move would renumber the whole column. Fractional positions change one row. |
| Working out "late" in the browser | The browser and the backend could disagree about today. The backend alone decides, so the spec's frontend test list no longer includes "late". |
| A test-only reset endpoint | It would be a way to wipe data through the API. The tests run the same reset command a person would. |
| react-beautiful-dnd | It's no longer maintained. dnd-kit is the maintained choice, and it supports keyboard dragging. |
| Chart.js, ECharts or nivo | Recharts is the most common React chart library, and it's enough for a line chart, bar chart and stacked bar. |
| Searching and paging on the server | At hundreds of records, loading a whole table and searching in the browser is simpler and instant. |
| Redux or Zustand | Nearly all state is server data, which TanStack Query already holds. Form state lives in React Hook Form. |
| Tailwind or a component kit such as MUI | The look is specific to mockup B. Tokens in CSS custom properties with CSS Modules follow it most directly, and Radix gives accessible behaviour without a look of its own. |
| Playwright's bundled Chromium | The stack names the installed Google Chrome. |
| Parallel end-to-end workers | They would share one database. This can come later with a database per worker, as the course suggests. |

## Proof

### Backend unit tests (pytest, `backend/tests/`)

- **`test_rules.py`:**
  - usual probabilities by stage
  - `is_late` for each stage, with dates before, on and after today
  - expected revenue rounding and sums
- **`test_stages.py`:**
  - a stage change sets the stage's probability
  - stage and probability changed together keeps the typed probability
  - Won or Lost sets the close date to today
  - leaving Won keeps the close date
  - every change writes one stage-change entry, and saving without a change writes none
- **`test_positions.py`:**
  - inserting at the top, the bottom, between two cards, and into an empty column
  - renumbering after 60 drops into the same gap keeps the order
- **`test_deletes.py`:**
  - **Organization:** its contacts are kept with no organization. Its deals and their deal-only activities are deleted, and activities also linked to a contact stay on the contact without the deal.
  - **Contact:** its deals are kept with no main contact. Contact-only activities are deleted, and those also linked to a deal stay on the deal.
  - **Deal:** deal-only activities and its stage changes are deleted, and those also linked to a contact stay on the contact.
  - The delete-impact counts match what's then deleted.
- **`test_timeline.py`:** activities and stage changes merged newest first, an activity linked to both records showing on both, and a contact's timeline leaving out stage changes.
- **API tests:**
  - **`test_api_organizations.py`, `test_api_contacts.py`, `test_api_deals.py`, `test_api_activities.py`:**
    - create, list (with counts and joined names), get, update and delete
    - a 422 for each required field, a bad email, and a value or probability out of range
    - a main contact from another organization is refused
    - changing a deal's organization clears a main contact who doesn't belong to it
  - **`test_api_pipeline.py`:** deals grouped and ordered by position, column and board totals (open deals only in the board's), and a move that changes the stage, probability, close date and position and writes one stage-change entry
- **`test_dashboard.py`:** against a small, known set of data:
  - each headline figure, including the change from last month and the win rate
  - revenue and deals won for each of the 12 months
  - the funnel and pipeline by stage
  - Overdue and Coming up follow-ups, with done ones left out
  - recent activity: the 10 newest, in order
- **`test_sample_data.py`:**
  - the counts are about right
  - every stage and status appears
  - at least 3 late deals, and at least 4 overdue and 4 upcoming follow-ups
  - a won deal in each of the past 12 months
  - every link points at a real record
  - the data is the same on every run
  - seeding again resets every change, including while another connection holds the database open
- **`test_persistence.py`:** a change survives closing and reopening the database, and a new database file is seeded on start-up.

### Frontend unit tests (Vitest, next to the code)

- **`format.test.ts`:** money with the currency, short money, dates, and dates and times
- **`stages.test.ts`:** stage order, probabilities and colors, and expected revenue with the same rounding as the backend
- **`greeting.test.ts`:** the greeting at the edges between morning, afternoon and evening
- **`DataTable.test.tsx`:**
  - search across columns, ignoring case
  - sorting ascending, then descending, then off
  - the row count, the empty-state message, and the row actions
- **`DealForm.test.tsx`:**
  - required fields show their messages
  - the contact picker is filtered by organization
  - the probability is sent only when edited
- **`ContactForm.test.tsx`** and **`ActivityForm.test.tsx`:**
  - required fields and the email check
  - an activity needs a contact or a deal
- **`ConfirmDelete.test.tsx`:** the consequences worded from the impact counts
- **`Board.test.tsx`:**
  - a move works out the new order and neighbour ids
  - column and board totals update at once
  - a failed save puts the card back
- **`FollowUps.test.tsx`:** grouping into Overdue and Coming up, and marking done removes the row
- **`Timeline.test.tsx`:** newest first, and stage-change entries have no edit or delete

### End-to-end tests (Playwright with Chrome, `e2e/`)

Every test fails on any console error or any request to an outside host. The tests run in one worker, against the test database reseeded before each file, with today fixed at 27 November 2026.

| Spec | Proves | Success criterion |
|---|---|---|
| `start.spec.ts` | The app opens on the dashboard with sample data. Every section shows records, with no outside network requests. | 1 |
| `organizations.spec.ts` | Add, search, sort, edit and delete an organization. The delete dialog shows the counts. Changes survive a refresh. | 2 |
| `contacts.spec.ts` | The same for a contact, including adding a lead and a customer, plus the status filter with its counts | 2, 3 |
| `deals.spec.ts` | The same for a deal. Late deals show "Late". | 2, 4 |
| `persistence.spec.ts` | A change survives a restart of its own backend on port 8002. Running the reset command brings back the sample data, and the open page shows it after a refresh. | 2 |
| `record-pages.spec.ts` | Each record's page shows its linked records, and the links go to the right pages | 3 |
| `pipeline.spec.ts` | A card dragged to another column changes its stage and probability, and the deals list shows both. A card dropped higher or lower in its own column stays there after a refresh. The totals change as soon as it drops. A deal added in a column starts at that stage. Late cards are black with "Late". Keyboard dragging works. | 4 |
| `timeline.spec.ts` | An activity logged with a follow-up shows newest first on the contact's and the deal's timelines. A stage change adds "Moved from X to Y". An activity can be edited and deleted. | 5 |
| `dashboard.spec.ts` | The figures match the API for the seeded data. Marking a deal Won changes revenue this month. A new follow-up shows under Coming up, and marking it done removes it. | 5, 6 |
| `look.spec.ts` | Axe finds no contrast failures on any page. The dashboard has the line chart, the bar chart and the pipeline visuals. Screenshots of the dashboard and pipeline are saved for comparison with mockup B. | 7 |

### Checked by a person (criterion 8)

- The app is used end to end in Chrome the way a salesperson would, covering every section and action above. Each screen is checked by eye against mockup B and the brand, and the console stays clean.
- `npm test` passes from a fresh clone after `npm install`.

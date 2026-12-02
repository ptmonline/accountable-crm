# Plan: sign-in, search and a user menu

How to build `docs/changes/multi-user/intent.md`. The product it builds is described in `docs/spec.md` and the area files, mainly `docs/specs/access.md`, `search.md`, `theme.md`, `records.md`, `platform.md` and `architecture.md`. Where this plan and the spec differ, the spec wins, and a difference found during the build is fixed in whichever is wrong.

## Files that change

The files are grouped into ten parts. Every file belongs to exactly one part, so each part can be built by a different agent without two of them editing the same file. A part may have work in more than one phase (see "Order of work"). Parts depend on each other only through the interfaces listed under "Shared interfaces" below. Those are settled before any part starts and are changed only by agreement.

### Part 1: Database and settings (backend)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]`, `alembic` and `pyjwt[crypto]` (the case for each is under "New dependencies"). All of this change's backend dependencies are added here, so no other part edits these files. |
| `backend/config.py` | Replace `db_path()` and `ACCOUNTABLE_DB` with `database_url()`, which reads `DATABASE_URL` and turns Supabase's `postgresql://` into `postgresql+psycopg://`. Add `is_sqlite()`, `supabase_url()`, `publishable_key()`, `test_sign_in()` (reads `ACCOUNTABLE_TEST_SIGN_IN`) and `require(name)`. `require` stops with "DATABASE_URL isn't set. Add it to .env." if the setting is missing. Keep `fixed_today()`. |
| `backend/db.py` | Build the engine from `database_url()`. Turn on SQLite's foreign-key pragma only for SQLite. For Postgres, use a small pool (5, with `pool_pre_ping`), because Supabase's session pooler allows few connections. Add a `users` table (`id` text primary key, the Supabase user id; `name` text, nullable; `email` text; `last_seen_at`). Add `created_by` and `updated_by` to organizations, contacts, deals and activities: nullable text columns linked to `users.id`. Remove `create_all()`, since the migrations make the tables now. |
| `backend/migrations/env.py` (new) | Alembic's environment. It takes the URL from `config.database_url()` and the tables from `db.metadata`, with batch mode for SQLite. |
| `backend/migrations/versions/0001_initial.py` (new) | Makes all six tables, including `users` and the four pairs of who-added columns, using Alembic's operations (no raw SQL). |
| `backend/migrate.py` (new) | `upgrade()`: applies the migrations the database hasn't had yet, set up in code with no `alembic.ini`. It returns whether the database had no tables before, so the caller knows to load the sample data. |
| `backend/seed.py` | Runs the migrations first. Empties and refills the five record tables but leaves `users`. On Postgres it moves each table's id sequence past the highest id it inserted, because the sample data sets its ids itself. On Postgres it also asks "Reset it to the sample data for everyone? Type yes to go on." and names the host it will reset. |
| `backend/tests/db_fixtures.py` (new) | Each test gets a fresh SQLite database. A template database is migrated once per test session and copied per test, so the migrations don't slow down every test. `ACCOUNTABLE_TODAY` is fixed, and the database settings come only from the test, never from `.env`. Holds the `conn` fixture that `conftest.py` used to define. |
| `backend/tests/test_persistence.py` | Uses `DATABASE_URL` in place of `ACCOUNTABLE_DB`. |
| `backend/tests/test_migrations.py` (new) | Tests for the migrations. |
| `backend/tests/test_config.py` (new) | Tests for the settings. |
| `backend/tests/test_seed.py` (new) | Tests for the seed's confirmation and the users it keeps. |

`backend/sample_data.py` doesn't change. Its rows have no `created_by` or `updated_by`, so they're stored empty and show as "Sample data". `backend/clock.py` doesn't change either: on Render, the `TZ` setting gives it the team's date.

### Part 2: Sign-in and the app (backend)

| File | Change |
|---|---|
| `backend/auth.py` (new) | `CurrentUser` and the `current_user` dependency. It reads `Authorization: Bearer`, checks the signature, issuer `<SUPABASE_URL>/auth/v1`, audience `authenticated` and expiry, and answers 401 "Sign in to continue" otherwise. Supabase's keys come from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` through PyJWT's `PyJWKClient`, which caches them and fetches again for a key id it hasn't seen. The user's row in `users` is added or updated only when the id, name or email differs from the copy held in memory, so a GET doesn't write every time. |
| `backend/test_sign_in.py` (new) | The test sign-in (decision 16). It makes an EC P-256 key in memory when the backend starts and signs one-hour tokens for three made-up users. "Test User" is `test@example.com`. "Second Tester" is `second@example.com`. The third, `noname@example.com`, has no display name, so initials from an email can be tested. All three share the made-up password `test-password`. Its `check_allowed()` stops the backend if the test sign-in is on with a database that isn't SQLite. |
| `backend/routers/auth.py` (new) | `GET /api/auth/config` and `POST /api/auth/test-sign-in`. The test sign-in route is registered only when the test sign-in is on. |
| `backend/main.py` | Changes on start, in routing and in serving: <ul><li>On start: `check_allowed()`, then `migrate.upgrade()`, and the sample data only when the database had no tables.</li><li>Routing: every router included with the `current_user` dependency, except health and the auth config. In phase 2, the search router.</li><li>Serving: when `frontend/dist` exists, it serves the files and sends `index.html` for any other address outside `/api`.</li></ul> |
| `backend/tests/conftest.py` | Imports the database fixtures from `db_fixtures.py`. Turns the test sign-in on for every test. `client` is signed in as Test User, `second_client` as Second Tester, and `anon_client` sends no token. |
| `backend/tests/test_auth.py` (new) | Tests for checking tokens. |
| `backend/tests/test_routes_need_sign_in.py` (new) | Tests that every route except the open two refuses a request with no token. |
| `backend/tests/test_users.py` (new) | Tests for the app's copy of each user. |
| `backend/tests/test_test_sign_in.py` (new) | Tests for the test sign-in, including its refusal to start with Postgres. |
| `backend/tests/test_serving.py` (new) | Tests for serving the built frontend. |

### Part 3: Who added it (backend)

| File | Change |
|---|---|
| `backend/services/users.py` (new) | Helpers that join `users` twice (as two aliases) onto a record query, and turn the result into `created_by` and `updated_by`, each as `{id, name}` or `null`. The name is the display name or, failing that, the email. |
| `backend/services/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `deletes.py` | Each query returns `created_by` and `updated_by`. Every create, update, move and delete takes a `user_id` and sets them. This includes the changes the app makes because of a user's save: <ul><li>clearing a main contact (`contacts.py`)</li><li>clearing the organization on contacts when an organization is deleted (`deletes.py`), which today doesn't touch `updated_at` either and now sets both</li></ul> Position renumbering doesn't set them. |
| `backend/schemas.py` | A `UserRef` model. `created_by` and `updated_by` on Organization, Contact, Deal and Activity. The request models don't change, and since they ignore unknown fields, a body can't set who added a record. |
| `backend/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py` | Take `user: CurrentUser` and pass `user.id` to the services. |
| `backend/tests/test_api_organizations.py`, `test_api_contacts.py`, `test_api_deals.py`, `test_api_activities.py`, `test_api_pipeline.py`, `test_deletes.py` | Check the new fields where they already check responses. |
| `backend/tests/test_who_added.py` (new) | Tests for who added and last changed each record. |

### Part 4: Search (backend)

| File | Change |
|---|---|
| `backend/services/search.py` (new) | Loads the id and name of every organization, contact and deal, with the details the dropdown shows, and filters in Python. It compares `str.casefold()` of the trimmed text and the name, puts names that start with the text first, sorts alphabetically within each group, and keeps 5 per group. Filtering in Python behaves the same on SQLite and Postgres, letters like "Ö" included, and `%` and `_` are taken literally. At today's hundreds of records it's fast, and the tables already load every record the same way. |
| `backend/routers/search.py` (new) | `GET /api/search?q=`, with its response models in this file rather than in `schemas.py`, which Part 3 owns. |
| `backend/tests/test_search.py` (new) | Tests for search. |

### Part 5: Sign-in (frontend)

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/auth-js` (the case is under "New dependencies"). |
| `frontend/src/auth/config.ts` (new) | Loads `GET /api/auth/config`. |
| `frontend/src/auth/session.tsx` (new) | `AuthProvider` and `useSession()`, giving the user, `signIn` and `signOut`. With Supabase, it uses auth-js's `AuthClient`, which stores the session, refreshes it and keeps tabs in step. With the test sign-in, it calls `POST /api/auth/test-sign-in` and keeps the token in local storage under `accountable-test-session`. It gives `api/client.ts` the current token, and on a 401 it ends the session with "Your session has ended. Sign in again." |
| `frontend/src/auth/SignInPage.tsx` and `.module.css` (new) | The sign-in screen as in `design.md`. In test mode, it lists the made-up users' emails and the password. |
| `frontend/src/auth/AuthGate.tsx` (new) | Shows the sign-in screen when signed out, and `<App key={user.id} />` when signed in. The key means that signing out, or signing in as someone else, starts the app afresh with an empty cache (see Part 8). |
| `frontend/src/auth/testing.tsx` (new) | `FakeSessionProvider`, for unit tests that render the app signed in. |
| `frontend/src/api/client.ts` | Adds the `Authorization` header from the token source, and calls the signed-out handler on a 401 instead of throwing a toast-able error. |
| `frontend/src/main.tsx` | Renders `AuthProvider` around `AuthGate` in place of `<App />`. |
| `frontend/src/main.test.tsx` | Updated for the new wrapping. |
| `frontend/src/auth/*.test.tsx` (new) | Unit tests for sign-in. |

### Part 6: Who added it (frontend), and the shared unit-test helpers

| File | Change |
|---|---|
| `frontend/src/api/types.ts` | `UserRef`, plus `created_by` and `updated_by` on Organization, Contact, Deal and Activity. |
| `frontend/src/components/AddedBy.tsx` and `.module.css` (new) | The "Added by …" and "Last changed by …" lines for a details panel. |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | Put `AddedBy` at the foot of the details panel. |
| `frontend/src/components/Timeline.tsx` and `.module.css` | "Added by …" on each activity. |
| `frontend/src/test/render.tsx` | The record factories get `created_by: null` and `updated_by: null`. `renderApp` wraps the app in `FakeSessionProvider` from Part 5. |
| `frontend/src/test/utils.tsx` | The same additions where it builds records. |
| `frontend/src/pages/RecordPages.test.tsx`, `frontend/src/components/Timeline.test.tsx` | Unit tests for who added it. |

### Part 7: Search (frontend)

| File | Change |
|---|---|
| `frontend/src/search/SearchBox.tsx` and `.module.css` (new) | The combobox and its dropdown, as in `search.md` and `design.md`. Waits 200 ms after typing before it searches, and shows the matching part in bold. |
| `frontend/src/search/useSearch.ts` (new) | The TanStack Query hook for `GET /api/search`, with its own query key so the record hooks in `api/hooks.ts` aren't touched. |
| `frontend/src/search/types.ts` (new) | The search response types, so `api/types.ts`, which Part 6 owns, isn't touched. |
| `frontend/src/search/*.test.tsx` (new) | Unit tests for search. |

### Part 8: The shell, the theme and the user menu (frontend)

| File | Change |
|---|---|
| `frontend/src/App.tsx` | Moves the `QueryClient` into `App` (one per mount), so remounting after a sign-out clears every record held. The layout gets the top bar above the page. |
| `frontend/src/App.module.css` | The main area's layout with the top bar. |
| `frontend/src/App.test.tsx` | Updated for the layout. |
| `frontend/src/components/TopBar.tsx` and `.module.css` (new) | The search box on the left and the user menu on the right. |
| `frontend/src/components/UserMenu.tsx` and `.module.css` (new) | A Radix dropdown menu, already a dependency, with the name and email, a radio group for the theme, and "Sign out". |
| `frontend/src/lib/initials.ts` (new) | Initials from a name or an email. |
| `frontend/src/lib/theme.ts`, `useTheme.ts` | Light, Dark or System. Saves `light`, `dark` or `system`. Works out the mode on show from `prefers-color-scheme` and follows its changes. |
| `frontend/index.html` | The inline script understands `system` and treats a missing or unknown value as System. |
| `frontend/src/components/Sidebar.tsx` and `.module.css` | The theme switch and the foot that held it come out. |
| `frontend/src/components/ThemeSwitch.tsx`, `.module.css`, `.test.tsx` | Deleted. |
| `frontend/src/components/Icon.tsx` | Adds `sun`, `monitor` and `sign-out`. `search` and `moon` are already there. |
| `frontend/src/styles/tokens.css` | Only the comments that mention the switch change, so they stay true. No token changes. |
| `frontend/src/lib/theme.test.ts`, `initials.test.ts` (new), `components/UserMenu.test.tsx` (new), `components/TopBar.test.tsx` (new) | Unit tests for the theme, the initials and the menu. |

### Part 9: End-to-end tests and ui-check

| File | Change |
|---|---|
| `playwright.config.ts` | The test servers get `DATABASE_URL=sqlite:///data/test.db`, `ACCOUNTABLE_TEST_SIGN_IN=1` and `ACCOUNTABLE_TODAY`, and nothing from `.env`. |
| `e2e/helpers.ts` | `reseed()` sets `DATABASE_URL`. A `signIn(page, user)` helper signs in through the test sign-in. |
| `e2e/fixtures.ts` | An automatic fixture that signs in as Test User before each test, which a spec can turn off. The existing check that fails a test on any request off this computer stays: it's what proves the tests never reach Supabase. |
| `e2e/persistence.spec.ts` | Uses `DATABASE_URL`. |
| `e2e/theme.spec.ts` | Rewritten for the user menu's Light, Dark and System. |
| `e2e/look.spec.ts` | Adds the sign-in screen, the open search results and the open user menu to the contrast checks. |
| `e2e/sign-in.spec.ts`, `e2e/search.spec.ts`, `e2e/who-added.spec.ts` (new) | End-to-end tests for each. |
| `.claude/agents/ui-check.md` | Expects `npm run dev:test`, signs in as Test User with the password shown on the sign-in screen, and checks the sign-in screen, the top bar, search and the menu in each mode. |

The other end-to-end specs don't change: the automatic sign-in fixture covers them.

### Part 10: Commands, deployment and docs

| File | Change |
|---|---|
| `package.json` (root) | Scripts only, no dependencies: <ul><li>`dev` loads `.env`</li><li>`dev:test` is new</li><li>`build` (`npm run build --workspace frontend`)</li><li>`start` runs the backend alone with `.env`</li><li>`seed` loads `.env`</li></ul> |
| `scripts/run-backend.mjs` | Takes `--env`, which loads `.env` with Node's own `process.loadEnvFile` when the file exists, so no dotenv package is needed. Without `--env`, `.env` is never read, which is how the tests run. Takes `--host`. |
| `scripts/with-env.mjs` (new) | Runs a command with `.env` loaded, for `seed`. |
| `scripts/dev-test.mjs` (new) | Starts the backend and frontend with a SQLite database `data/dev-test.db`, the test sign-in and no `.env`. |
| `render.yaml` (new) | Described under "Render settings" below. |
| `.env.example` (new) | The three settings, empty. |
| `README.md` | How to run it, set up `.env`, add a user and their display name in Supabase, and deploy to Render. |
| `docs/TECH_STACK.md` | Postgres on Supabase, Supabase Auth, Alembic, PyJWT, auth-js and Render. |
| `docs/STATUS.md` | What was built. |
| `docs/spec.md` and `docs/specs/*.md` | Fixes for anything the build shows the spec got wrong. |

**Render settings (`render.yaml`):**

- one web service on the free plan, Python runtime
- build: install uv, `uv sync --frozen --no-dev`, `npm ci`, `npm run build`
- start: `uv run --no-sync uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
- health check: `/api/health`
- `PYTHON_VERSION` and `NODE_VERSION` set
- `TZ` set to the team's time zone
- `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with `sync: false`, so they're entered in Render, not written in the file
- deploys automatically once checks pass on `main`

`.github/workflows/ci.yml` doesn't change. CI runs `npm run check:quick` with no `.env` and no secrets, which is one of the success criteria.

### Shared interfaces

These are settled before the parts start.

**Settings and database (Part 1):**

- `config.database_url()`, `is_sqlite()`, `supabase_url()`, `publishable_key()`, `test_sign_in()`, `require(name)`
- the `users` table, and the `created_by` and `updated_by` columns, as in Part 1
- `migrate.upgrade() -> bool`, which says whether the database had no tables before

**The user (Part 2):**

- `auth.CurrentUser(id, name, email)`
- `auth.current_user`, a FastAPI dependency

**API answers:**

- every organization, contact, deal and activity has `created_by` and `updated_by`, each `{"id", "name"} | null`
- `GET /api/auth/config` answers either `{"mode": "supabase", "supabase_url", "publishable_key"}` or `{"mode": "test", "users": [{"email", "name"}], "password"}`
- `POST /api/auth/test-sign-in` takes `{email, password}` and answers `{access_token, expires_at, user: {id, name, email}}`, or 401 with "That email and password don't match."
- `GET /api/search?q=` answers `{organizations: [{id, name, industry}], contacts: [{id, name, organization_name}], deals: [{id, name, organization_name, stage}]}`

**Frontend:**

- `useSession()` gives `{user: {id, name, email}, signOut}`, and `FakeSessionProvider` stands in for it in unit tests (Part 5)
- `<SearchBox />` (Part 7)
- `<TopBar />` and `<UserMenu />` (Part 8)

### New dependencies

The intent asks for none unless the plan makes the case. These four are needed:

- **`psycopg[binary]`** (backend): SQLAlchemy needs a driver to reach Postgres. Version 3 is the current one, and the binary build needs nothing compiled.
- **`pyjwt[crypto]`** (backend): it checks Supabase's signed tokens (ES256 or RS256) against the project's published keys, caching them through `PyJWKClient`. Doing that by hand would be security code with no tests behind it. The `crypto` extra brings `cryptography`, which the test sign-in also uses to make its key.
- **`alembic`** (backend): the intent asks for migrations that run on start. Alembic is SQLAlchemy's own migration tool. It records which migrations a database has had, and its operations work on both SQLite (in batch mode) and Postgres without raw SQL. A hand-made version would need raw `ALTER TABLE` for the next change to the tables.
- **`@supabase/auth-js`** (frontend): signing in with a password, storing the session, refreshing the token before it expires, keeping tabs in step and signing out. It's the auth part of `@supabase/supabase-js` on its own, without the database, storage and realtime clients this app doesn't use.

Two settings need no new package: Node's `process.loadEnvFile` loads `.env`, and the frontend gets the Supabase settings from the backend at run time.

## Order of work

Three phases, in the order the intent asks for. Within a phase the parts can be built at the same time. Each phase ends with `npm run check` passing before the next one starts.

### Phase 1: Sign-in and the database

1. **Part 1** first, because everything else stands on it:
   - `config.py`, `db.py`, the migrations, `migrate.py`, `seed.py` and `db_fixtures.py`
   - the existing backend tests passing on migrated SQLite databases
2. Then, at the same time:
   - **Part 2:** `auth.py`, `test_sign_in.py`, `routers/auth.py`, `main.py` (start, routers behind sign-in, serving `frontend/dist`) and `conftest.py`. All backend tests are signed in from here on.
   - **Part 3:** the who-added columns through the services, schemas and routers.
   - **Part 5:** the sign-in screen, the session, the gate and the token in every request.
   - **Part 6:** the "Added by" lines, the record factories and `renderApp` wrapped in `FakeSessionProvider`.
   - **Part 8, phase 1 work:** the `QueryClient` moves into `App`, and the new icons.
   - **Part 9, phase 1 work:** `playwright.config.ts`, `helpers.ts`, `fixtures.ts`, `persistence.spec.ts`, `sign-in.spec.ts` and `who-added.spec.ts`. The existing specs then run signed in.
   - **Part 10, phase 1 work:** the scripts, `dev:test`, `build`, `start`, `seed` with `.env`, `render.yaml` and `.env.example`.
3. Check against Supabase by hand (success criterion 6, Proof step 5).

Phase 1 has no top bar yet, so there's no way to sign out in the app. Signing out arrives with the menu in phase 3.

### Phase 2: Search

- **Part 4:** the search service and route.
- **Part 2:** registers the search router in `main.py`.
- **Part 7:** the search box and its dropdown.
- **Part 8:** `TopBar` with the `SearchBox` (the initials come in phase 3), and the layout in `App.tsx`.
- **Part 9:** `search.spec.ts`.

### Phase 3: The user menu

- **Part 8:**
  - `UserMenu` with the name, the theme and "Sign out", added to `TopBar`
  - `initials.ts`
  - System in `theme.ts`, `useTheme.ts` and `index.html`
  - the switch out of the sidebar, and `ThemeSwitch` deleted
- **Part 9:**
  - the rewritten `theme.spec.ts`
  - the sign-out tests in `sign-in.spec.ts`
  - the contrast checks in `look.spec.ts`
  - `ui-check.md`
- **Part 10:**
  - `README.md`, `TECH_STACK.md` and `STATUS.md`
  - any fixes to the spec

Then the Test stage: `npm run check`, ui-check against `npm run dev:test`, and the checks against Supabase in Proof.

## Risks

1. **Ids in the sample data on Postgres.** The sample data inserts its own ids. On Postgres the id sequences don't move with them, so the first record anyone adds would collide with id 1. `seed.py` sets each sequence past the highest id after loading. The unit tests run on SQLite and can't catch this, so Proof step 5 adds a record on Supabase straight after a seed.
2. **Supabase's signing keys.** The backend checks tokens against the project's public keys (JWKS). A project still on the legacy shared-secret (HS256) signing has no public keys, and every sign-in would be refused. Before Part 2 starts, check the project's "JWT signing keys" in Supabase's dashboard. If they're legacy, move to asymmetric keys there. The app never takes the shared secret.
3. **The test sign-in left on in production.** It's guarded three ways:
   - it works only with `ACCOUNTABLE_TEST_SIGN_IN`
   - the backend refuses to start if that setting is on with a database that isn't SQLite
   - `render.yaml` and `.env.example` don't mention the setting

   A unit test proves the refusal, and the reviewer should check that nothing else can turn the test sign-in on.
4. **`.env` reaching the tests.** Only `run-backend.mjs --env` and `with-env.mjs` read `.env`. pytest, Vitest, Playwright's servers and `dev:test` never do, and Playwright's fixture fails any request that leaves this computer. Proof step 1 runs `npm run check` both with and without a filled-in `.env`.
5. **Supabase's connection limit.** The session pooler allows few connections on the free plan. A pool of 5 with `pool_pre_ping` keeps the app inside it and recovers from connections the pooler drops.
6. **"Today" on Render.** Render runs on UTC. `TZ` in `render.yaml` sets the team's time zone, which the person needs to give before `render.yaml` is written. Activity times have no time zone, so the team shares one.
7. **Render's build.** It needs Node and uv on the Python runtime. `npm ci` runs the `prepare` script (`lefthook install`), which may fail there. Check whether `LEFTHOOK=0` skips it, and if not, skip the prepare script in Render's build. If Node isn't on the Python runtime, the build installs it from `.nvmrc`. Check this on the first deploy.
8. **Free plans sleep.** Render's free service sleeps after about 15 minutes idle, and the first request then takes up to a minute. Supabase's free projects pause after a week unused. Neither is fixed here. They're in the spec and the README.
9. **Test speed.** Every unit test must run in under a second. The migrations run once per test session onto a template database that's copied per test, and the test signing key is made once per session. Proof step 1 checks the slowest tests.
10. **A shared database at seed time.** `npm run seed` against Supabase resets everyone's data. It names the host and asks for `yes` first.
11. **Two people changing one record.** The last save wins (decision 13). Nothing locks records, and a page shows others' changes only when it's reopened or the window regains focus.
12. **Display names.** The display name sits in the user's metadata under `display_name`. Supabase's "Add user" form may not have a field for it, so the README gives the dashboard steps or one SQL statement for the SQL editor. Check this against the project before writing the README.

## Proof

### Unit tests, backend (pytest)

Every test runs on its own SQLite database, signed in through the test sign-in, with no network.

**Settings and migrations:**

- `DATABASE_URL` with `postgresql://` becomes `postgresql+psycopg://`, and a missing setting stops with its name.
- The migrations make all six tables on an empty database. A second run changes nothing. `upgrade()` reports whether the database was new.
- The app loads the sample data on start only when the database had no tables.
- The seed asks before resetting a Postgres URL and stops on anything but `yes`. It doesn't ask for SQLite. It keeps the `users` table.
- The existing persistence tests pass with `DATABASE_URL`.

**Signing in:**

- A good token signed by the test's key is accepted, and the user comes from `sub`, `email` and `user_metadata.display_name`.
- These are refused with 401 "Sign in to continue":
  - no header, or a header that isn't `Bearer`
  - a malformed token, or an expired one
  - a token signed by another key
  - the wrong issuer, or the wrong audience
- The Supabase key path is tested with a fake JWKS client, so it makes no network call.
- Every route the app has answers 401 with no token, except `GET /api/health` and `GET /api/auth/config`. The test builds this list from the app's routes, so a new route can't be missed.
- `GET /api/auth/config` gives the Supabase URL and publishable key in Supabase mode, and the test users in test mode.
- The test sign-in:
  - accepts the made-up users with the made-up password
  - refuses a wrong password with "That email and password don't match."
  - doesn't exist without the setting
  - stops the backend with a Postgres URL

**Users and who added it:**

- A user's row is added on their first request and updated when the name or email in the token changes.
- For each kind of record, through the API:
  - creating sets `created_by` and `updated_by` to the user
  - another user's edit changes only `updated_by`
  - a `created_by` sent in the body is ignored
  - a record from the factories with no user answers `null`
- Moving a deal on the board sets `updated_by`. Marking a follow-up done sets the activity's `updated_by`.
- A contact moving to another organization sets `updated_by` on the deals whose main contact it clears.
- Deleting an organization sets `updated_by` and `updated_at` on the contacts it clears.
- Renumbering a column leaves `updated_by` alone.
- A user with no display name is named by their email.

**Search:**

- It finds an organization, a contact and a deal by part of a name in another case, including a name with a letter like "Ö".
- Names that start with the text come first, then alphabetical order.
- It returns at most 5 of each kind and leaves out empty groups.
- `%` and `_` are taken literally.
- An empty `q`, or one of only spaces, answers three empty lists.

**Serving:**

- With a `frontend/dist` folder, `/` and `/deals/3` give `index.html`, and a file under `assets` is served.
- `/api/unknown` still answers JSON 404 (401 without a token).

### Unit tests, frontend (Vitest)

**Signing in:**

- The sign-in form's required messages, a wrong password's message, and the "can't reach" message.
- In test mode, the form lists the made-up users.
- A 401 from any request shows the sign-in screen with "Your session has ended. Sign in again."
- Signed out, the gate shows the sign-in screen at any path. Signed in, it shows the page.
- Signing out remounts the app, so nothing from before is shown.
- The client sends `Authorization: Bearer` with the current token.

**Who added it:**

- A record page shows "Added by Maria Lopez, 12 Mar 2026". "Last changed by" shows only when someone else changed it, or later. The sample data shows "Added by Sample data".
- A timeline activity shows "Added by" with the name.

**Search:**

- Nothing is fetched for an empty box or one of only spaces, and it waits after typing.
- The groups come in order, the matching part is bold, and "Nothing matches" and the error message show when they should.
- The arrow keys move across groups, Enter opens the highlighted result and clears the box, and Escape closes, then clears on a second press.
- The combobox roles and names are right.

**The user menu and the theme:**

- Initials: "Maria Lopez" gives "ML", "Cher" gives "C", "Jean-Luc de la Cruz" gives "JC", and an email with no name gives its first letter in capitals.
- The menu shows the name and email, the three theme choices with the current one checked, and "Sign out", which calls `signOut`.
- The theme:
  - nothing stored, an unknown value, or storage that can't be read means System
  - System follows a mocked `prefers-color-scheme` and its change
  - Light and Dark are saved and applied
- The sidebar has no theme switch.

**Speed:** `npm run test:frontend` and `npm run test:backend` report no test over a second. Check the slowest with `uv run pytest --durations=10` and Vitest's slow-test report.

### End-to-end tests (Playwright)

They run on their own servers and SQLite database with the test sign-in. The fixture fails any request off this computer, so they never reach Supabase.

**Signing in:**

- Signed out, `/`, `/deals` and `/deals/1` each show the sign-in screen, and an API request with no token answers 401.
- A wrong password shows its message.
- Signing in on `/deals/1` opens that deal. A reload keeps you signed in.
- Signing out from the menu shows the sign-in screen, and the back button doesn't show the old page.

**Who added it:**

- Test User adds an organization, and its page shows "Added by Test User".
- Second Tester edits it, and the page shows "Last changed by Second Tester".
- An activity logged by Test User shows "Added by Test User" on the timeline.
- A sample-data record shows "Added by Sample data".

**Search:**

- "NORTH" finds Northwind Traders under Organizations. Part of a contact's name in lower case finds the contact. Part of a deal's name finds the deal, with its stage.
- Arrow down and Enter opens the record, and a click opens one too.
- "zzzz" shows "Nothing matches "zzzz"."

**The user menu and the theme:**

- The initials show for Test User ("TU").
- Choosing Dark, then Light, changes the page and survives a reload.
- System with Playwright emulating a dark device shows dark. Switching the emulation to light changes the page without a reload.
- A browser that has never chosen starts on System.

**Unchanged, now signed in:** every existing spec still passes: records, pipeline, dashboard, timeline, forms, persistence and the console check.

**Contrast:** axe finds no contrast failures on every page, the sign-in screen, the open search results and the open user menu, in light mode and in dark mode.

### Checks by hand

1. Run `npm run check` twice, once with the three settings filled in `.env` and once with `.env` moved away. Both pass, and neither reaches Supabase.
2. CI passes on the branch with no secrets.
3. ui-check, against `npm run dev:test`, reports nothing broken or off-brand on any page, the sign-in screen, the search dropdown or the menu, in either mode.
4. Run `npm run dev` against Supabase. Sign in as the real user, add a contact, and see "Added by" with their display name.
5. Run `npm run seed` against Supabase and confirm with `yes`. Add an organization straight after, which proves the sequences moved (Risk 1). Then check through the Supabase MCP server, read-only, that:
   - the tables and `alembic_version` exist
   - the sample data's `created_by` is empty
   - the new row's `created_by` is the user's id
6. Run `npm run build` and then `npm start`. The app on port 8000 serves the pages and the API, and reloading `/deals/1` works. Sign in against Supabase (success criterion 6).
7. After the merge, Render builds from `render.yaml`, `/api/health` answers, and the onrender.com address signs in and shows the data.

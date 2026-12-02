# Spec: Architecture

How the code is organized, and what the tests cover. How the mode is applied in the frontend is under "How it's built" in `theme.md`, the settings and commands are in `platform.md`, and the rules for signing in are in `access.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Backend (`backend/`)

- FastAPI app with routers per record: `/api/organizations`, `/api/contacts`, `/api/deals`, `/api/activities`, plus `/api/dashboard`, `/api/pipeline`, `/api/search` and `/api/auth`.
- SQLAlchemy Core tables, on Postgres in use and SQLite in the tests. The Python code does all the queries, with no raw SQL, and nothing that works on only one of the two. Foreign keys are on in both.
- A `users` table holds the app's copy of each user (decision 15): the Supabase user id, display name and email, and when they were last seen. Organizations, contacts, deals and activities have `created_by` and `updated_by`, each a link to `users`, empty for the sample data.
- Pydantic models for requests and responses.
- The stage rules, delete rules and position rules sit in a service layer, so the board and the edit form share them.
- The database comes from `DATABASE_URL` (`platform.md`). The tests point it at a SQLite file of their own.
- **Migrations** are Alembic's, in `backend/migrations/versions/`, numbered from `0001_initial.py`. `backend/migrate.py` applies them in code on start, with no `alembic.ini`. There's no `script.py.mako` template, so a new migration is written by hand, copying the shape of the last one, rather than made with `alembic revision`.
- In use, the backend also serves the built frontend from `frontend/dist`: any address outside `/api` that isn't a file gets `index.html`, so the app's own addresses work on a reload.

### Signing in

- **Every route checks the token,** through one shared dependency, except `GET /api/health`, `GET /api/auth/config` and, when the test sign-in is on, `POST /api/auth/test-sign-in`. Any other address under `/api`, or a method a route doesn't take, answers 404 "Not found" to a signed-in request, and 401 without a token, so nothing about the API shows before signing in. A missing, malformed, expired or wrongly signed token answers 401 with `{"errors": [{"field": null, "message": "Sign in to continue"}]}`.
- **Checking a token:** the browser sends Supabase's access token as `Authorization: Bearer <token>`. The backend checks its signature against the project's public signing keys, fetched from Supabase (`SUPABASE_URL`) and kept in memory, with a fresh fetch when a token names a key it hasn't seen. It also checks the issuer, the audience (`authenticated`) and the expiry. The user is the token's `sub`, with the email and `user_metadata.display_name` from the token. It never calls Supabase's database or uses a secret key.
- **The user's copy:** on each request the backend adds the user's row in `users`, or updates it when the name or email has changed.
- **Who changed a record:** the services take the signed-in user from the route and set `created_by` and `updated_by`. Request bodies have no such fields.
- **`GET /api/auth/config`** answers with what the sign-in screen needs: either the Supabase URL and publishable key, or that the test sign-in is on, with the made-up users' emails. The browser gets the publishable key here, so it isn't built into the frontend.
- **Test sign-in (decision 16):** turned on by `ACCOUNTABLE_TEST_SIGN_IN`, and only when `DATABASE_URL` is a SQLite file: with a Postgres database the backend refuses to start. When it's on, the backend makes a signing key in memory when it starts, offers `POST /api/auth/test-sign-in` for the made-up users fixed in the test code, and checks tokens against that key instead of Supabase's. Without the setting, that route doesn't exist.

The endpoints:

| Method and path | Does |
|---|---|
| `GET /api/organizations` | List, with contact and deal counts and open pipeline value |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Update |
| `GET /api/organizations/{id}/delete-impact` | The counts for the delete dialog |
| `DELETE /api/organizations/{id}` | Delete, applying the delete rules |
| *(the same six for contacts and deals)* | |
| `GET /api/contacts/{id}/timeline`, `GET /api/deals/{id}/timeline` | Activities and stage changes, newest first |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Activities, including marking done |
| `GET /api/pipeline` | Open and closed deals grouped by stage, in position order, with column and board totals |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id}`: change stage and position in one step |
| `GET /api/dashboard` | Every dashboard figure in one response |
| `GET /api/search?q=` | Up to 5 organizations, contacts and deals whose names contain the text (`search.md`) |
| `GET /api/health` | `{"status": "ok"}`, with no sign-in |
| `GET /api/auth/config` | How the sign-in screen signs in, with no sign-in |
| `POST /api/auth/test-sign-in` | Only with the test sign-in on: a token for a made-up user |

Every record the API returns for an organization, contact, deal or activity includes `created_by` and `updated_by`, each as `{id, name}` with the display name or email, or `null` for the sample data.

## Frontend (`frontend/`)

- React with TypeScript and Vite. Signed out, the app shows only the sign-in screen. Signed in, React Router shows the sections and record pages:
  - `/` (Dashboard)
  - `/organizations` and `/organizations/:id`
  - `/contacts` and `/contacts/:id`
  - `/deals` and `/deals/:id`
  - `/pipeline`
- TanStack Query for loading and saving data, with the cache refreshed after each change, so every screen shows the latest data.
- Libraries:
  - TanStack Table for the tables
  - Recharts for the charts
  - dnd-kit for the pipeline board
  - React Hook Form with Zod for forms
  - Radix UI primitives for dialogs, menus, popovers and tooltips
  - `@fontsource` for the fonts
  - date-fns for dates
- Signing in goes through Supabase Auth from the browser (`@supabase/auth-js`), with the URL and publishable key from `GET /api/auth/config`, or through `POST /api/auth/test-sign-in` when the test sign-in is on. Every API request carries the access token. A 401 shows the sign-in screen, and signing out clears TanStack Query's cache. `frontend/src/auth/backends.ts` puts the two ways of signing in, Supabase and the test sign-in, behind one interface, so the rest of the app doesn't know which is in use.
- The top bar, with search and the user menu, is part of the layout around every page.
- In development, Vite sends `/api` requests on to the backend. In use, the backend serves the built frontend itself, from the same address.

## Tests

- **Backend (pytest):**
  - the stage rules (probability, close date, stage-change entries)
  - every delete rule
  - positions, including renumbering
  - late and expected revenue
  - every dashboard figure, against known data
  - validation
  - checking tokens: a good one, and missing, malformed, expired, wrongly signed, wrong issuer and wrong audience ones, signed with a key the test makes
  - every route except the open ones refusing a request with no token, with the list of routes taken from the app itself, so a new route can't be missed
  - who added and last changed each kind of record, through the API, including changes the app makes because of a user's save
  - the user's copy being added and updated
  - search: each kind, any case, names that start with the text first, at most 5 of each, `%` and `_` taken literally
  - the test sign-in refusing to start with a Postgres database
  - the migrations, applied to an empty database and then a second time with no change
- **Frontend (Vitest):**
  - money and date formatting
  - expected revenue sums (whether a deal is late comes from the backend)
  - table search and sort
  - form validation
  - reading, saving and applying the theme, including System following the device and a missing or unknown stored value
  - initials from a name, a one-word name and an email
  - the search box's keyboard handling and grouping
  - the sign-in form's messages, and a 401 showing the sign-in screen
- **End to end (Playwright with Chrome),** run on their own servers and database, with the test sign-in and the made-up users, never touching Supabase, covering:
  - signed out, each page showing the sign-in screen, and the API refusing
  - signing in, a wrong password's message, staying signed in after a reload, and signing out
  - landing on the dashboard with sample data
  - creating, searching, sorting, editing and deleting each record, then refreshing
  - the status filter
  - linked records on each page
  - dragging a card across columns and within a column, then refreshing
  - totals changing on the drop
  - adding a deal in a column
  - logging an activity with a follow-up and seeing it on the dashboard
  - marking a deal Won and seeing the dashboard change
  - choosing Light, Dark and System in the user menu, the choice being kept after a reload, and System following the device's setting (emulated by Playwright)
  - searching for an organization, a contact and a deal by part of a name in another case, and opening one from the keyboard
  - a record added by one made-up user showing "Added by" with their name, and "Last changed by" after the other changes it
  - no errors in the console on any page
  - no color-contrast failures from axe on any page, the sign-in screen, the search results and the user menu included, in light mode and in dark mode
- **Speed:** every unit test, frontend and backend, runs in under a second on the developer's computer, because CI runs on a much slower machine.

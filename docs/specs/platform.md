# Spec: Platform

How Accountable runs, keeps its data, is set up with sample data and is deployed. The code's structure and the tests are in `architecture.md`, and signing in is in `access.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

9. **Bundled fonts.** The three fonts are bundled with the app through `@fontsource` packages instead of loading from Google Fonts.
10. **Sample data and the calendar.** The sample data is dated relative to the day it's created, so charts, late deals and overdue follow-ups look right after every `npm run seed`. Data created weeks ago ages naturally, as real data would.

## Settings

The app's settings live in `.env` (git-ignored) on a computer, and in the service's environment on Render. `.env.example` lists them with no values.

| Setting | Holds |
|---|---|
| `DATABASE_URL` | The Postgres connection string for Supabase's session pooler, password included |
| `SUPABASE_URL` | The Supabase project's address |
| `SUPABASE_PUBLISHABLE_KEY` | The project's publishable key, the only key the browser ever gets |

- Nothing else from Supabase is needed: no secret key or service-role key.
- The app, `npm run dev` and `npm run seed` stop at once if a setting is missing, naming it: "DATABASE_URL isn't set. Add it to .env."
- The tests never read these settings, whether `.env` has them or not: they set their own (`architecture.md`).
- Accountable needs an internet connection to reach Supabase. The tests don't.

## Sample data

Created by `npm run seed`, and on start when the database has no tables yet. Dates are relative to the day it runs. Supabase starts with the sample data; the data in an earlier local SQLite file isn't moved, and the app no longer uses that file.

- About 12 organizations across at least 6 industries (for example software, manufacturing, healthcare, retail, logistics, finance), with websites and short notes.
- About 40 contacts, with every status represented. Most belong to an organization, and a few don't.
- 30 deals across every stage (14 won, 3 lost and 13 open, 4 of them late):
  - Won and Lost deals with close dates spread over the past 12 months, so every month of the charts has data and the trend is believable. Some months have two won deals, so the bar chart isn't flat.
  - Open deals with expected close dates over the next 3 months.
  - At least 3 open deals running late.
  - Values from US$ 5,000 to US$ 250,000.
- About 80 activities across contacts and deals, of all three types, some linked to both.
  - At least 4 overdue follow-ups, at least 4 coming up in the next 14 days, and some done.
- Stage-change entries for every deal that moved past New, with dates that make sense.
- No record has a user: they all show "Sample data" as who added them (`access.md`).

The sample data is fixed in code rather than random, so it's the same every time.

## Persistence and migrations

- The data lives in Postgres on Supabase, which everyone shares. The backend reaches it through `DATABASE_URL`.
- Every change is saved by the time the request returns, so it survives a refresh and a restart.
- The theme is the one setting kept in the browser rather than the database (decision 12). The session is kept in the browser too (`access.md`).
- **Migrations:** changes to the tables are numbered migrations kept with the backend. On start, the backend applies any the database hasn't had yet, in order, each once, before it answers any request. If a migration fails, the app doesn't start, and the database is left as it was before that migration. The first migration makes today's tables, so a new database and the test databases go through the same steps.
- A database that already has tables but no record of its migrations, such as a local SQLite file made before migrations existed (`data/accountable.db` or `data/test.db`), can't be upgraded. The app stops before it answers anything with "The database at <file or host> was made before the migrations and can't be upgraded. Delete the file, or point DATABASE_URL at an empty database, and start again." Those files are disposable: deleting one starts afresh.

## Commands

- `npm run dev` starts the backend (port 8000) and the frontend (port 5173) together, against Supabase, and prints the address to open.
- `npm run dev:test` starts the app the way the end-to-end tests do, for ui-check and for trying things out without Supabase or the internet: its own SQLite database with the sample data, and the test sign-in (decision 16) with the made-up users, on the same ports as `npm run dev`. The sign-in screen shows the made-up users' emails and password, so anyone can sign in.
- `npm run seed` empties the tables and refills them with the sample data, in place, so it works while the app is running. Because everyone shares the database, it first says which database it will reset and asks "Reset it to the sample data for everyone? Type yes to go on." Anything else stops it. The tests reset their own SQLite databases without asking.
- `npm run build` builds the frontend into `frontend/dist`.
- `npm start` runs the built app the way Render does: the backend alone on port 8000, serving the built frontend and the API, against Supabase.
- `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests against databases of their own (SQLite files), and fails if any fail or if the unit tests cover less than 80% of the frontend or backend code. Every unit test runs in under a second.
- `npm run check` runs the formatting, lint, complexity, type and secret checks, then `npm test`, and fails if any fail. `npm run check:quick` does the same without the end-to-end tests, and `npm run format` fixes the formatting. Neither touches Supabase, with or without the settings in `.env`.
- All of them work on Mac, Linux and Windows. The tests and `npm run dev:test` need no internet connection once the dependencies are installed; the rest need one, for Supabase.

## Deploying to Render

- Accountable runs on Render's free plan as one web service, which answers at its onrender.com address. `render.yaml` in the repo describes it. It runs in Render's Frankfurt region, which can't be changed once the service exists.
- The service installs the backend (`uv sync`) and builds the frontend (`npm ci --ignore-scripts`, which leaves out the git hooks a deploy doesn't need, then `npm run build`), then starts the backend, which applies the migrations, serves the built frontend for every address outside `/api`, and serves the API under `/api`.
- Render checks the service with `GET /api/health`.
- `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are entered in Render's dashboard. `render.yaml` names them without values. `TZ` is set in `render.yaml` to the team's time zone, `Europe/Madrid`, for "today" (decision 8).
- Render deploys each push to `main` once CI passes.
- On the free plan the service sleeps after about 15 minutes with no requests, and the first request after that takes up to a minute while it wakes.

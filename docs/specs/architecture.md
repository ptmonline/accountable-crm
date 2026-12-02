# Spec: Architecture

How the code is organized, and what the tests cover. How the mode is applied in the frontend is under "How it's built" in `theme.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Backend (`backend/`)

- FastAPI app with routers per record: `/api/organizations`, `/api/contacts`, `/api/deals`, `/api/activities`, plus `/api/dashboard` and `/api/pipeline`.
- SQLAlchemy Core tables. The Python code does all the queries, with no raw SQL. Foreign keys are on.
- Pydantic models for requests and responses.
- The stage rules, delete rules and position rules sit in a service layer, so the board and the edit form share them.
- The database path comes from an environment variable, `ACCOUNTABLE_DB`, defaulting to `data/accountable.db`. The tests point it at their own file.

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

## Frontend (`frontend/`)

- React with TypeScript and Vite. React Router for the sections and record pages:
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
- In development, Vite sends `/api` requests on to the backend.

## Tests

- **Backend (pytest):**
  - the stage rules (probability, close date, stage-change entries)
  - every delete rule
  - positions, including renumbering
  - late and expected revenue
  - every dashboard figure, against known data
  - validation
- **Frontend (Vitest):**
  - money and date formatting
  - expected revenue sums (whether a deal is late comes from the backend)
  - table search and sort
  - form validation
  - reading, saving and applying the mode, including a missing or unknown stored value
- **End to end (Playwright with Chrome),** run on their own servers and database, covering:
  - landing on the dashboard with sample data
  - creating, searching, sorting, editing and deleting each record, then refreshing
  - the status filter
  - linked records on each page
  - dragging a card across columns and within a column, then refreshing
  - totals changing on the drop
  - adding a deal in a column
  - logging an activity with a follow-up and seeing it on the dashboard
  - marking a deal Won and seeing the dashboard change
  - turning dark mode on and off with the sidebar switch, and dark mode being kept after a reload
  - no errors in the console on any page
  - no color-contrast failures from axe on any page, in light mode and in dark mode

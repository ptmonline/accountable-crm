# Status

## Done

- **Intent** (`docs/changes/mvp/intent.md`): finalized after an interview. It now includes the rules for the data (default probability of close by stage, closing dates, required fields, what deleting a record does to linked records), activities linked to a contact, a deal or both, and the size of the sample data.
- **Spec** (`docs/spec.md`): requirements, architecture and design for the MVP, following the brand skill. The ten concerns raised while writing it are settled, listed as decisions at the top. As an experiment, the colors are black, white and yellow only, in place of the brand skill's palette (decision 2). The brand skill itself is unchanged.
- **Mockups** (`docs/mockups/`): three directions for the dashboard and pipeline, each an HTML file with a screenshot beside it: A Ledger, B Signal and C Paper. B (Signal) is chosen, and `docs/spec.md` records it under "Chosen mockup".
- **Plan** (`docs/changes/mvp/plan.md`): the files that change, the build in nine phases (0 to 8), the risks and the tests that prove it. Questioned and revised: it now pins down the tables, API shapes, edge cases and test harness, and lists what was decided against.

- **The MVP build** (all nine phases of `docs/changes/mvp/plan.md`): the backend (FastAPI, SQLAlchemy Core, SQLite), the frontend (React, Vite) with all five sections, the record pages, timelines and the pipeline board, the sample data, and the three commands. Every test in the plan's "Proof" section is written and passes.

- **Docs reorganized for future changes** (1 December 2026): the MVP's intent and plan moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement from the intent, and is the authority; it takes in the choices made during the build and the review fixes listed below. `AGENTS.md` says to read the spec first and only the current change's folder, `docs/changes/<branch name>/`. `docs/REVIEW.md` flags code the spec doesn't describe. No code changed.

## How to run it

Needs Node 24 or later (`.nvmrc` says 26) and [uv](https://docs.astral.sh/uv/). Google Chrome is needed for the end-to-end tests.

| Command | Does |
|---|---|
| `npm install` | Installs the frontend and test tools. `uv` installs the Python side by itself on first use. |
| `npm run dev` | Starts the backend on port 8000 and the frontend on port 5173. Open http://localhost:5173. The first start creates `data/accountable.db` with the sample data. |
| `npm run seed` | Resets `data/accountable.db` to the sample data. Works while the app is running; refresh the page afterwards. |
| `npm test` | Runs the Vitest, pytest and Playwright tests in turn (`scripts/run-tests.mjs`). It runs every set even when an earlier one fails, prints a pass or fail summary, and exits with an error if any set failed. The end-to-end tests start their own servers (ports 8001 and 5174) on `data/test.db`, with today fixed at 27 November 2026, so they never touch your data and can run while `npm run dev` is running. |

`npm run test:frontend`, `npm run test:backend` and `npm run test:e2e` run one set at a time.

## Tests

- **Backend (pytest, `backend/tests/`):** 82 tests for the stage rules, positions (including 60 drops into one gap), every delete rule, timelines, every endpoint's success and error cases, every dashboard figure against known data, the sample data and persistence.
- **Frontend (Vitest, beside the code):** 58 tests for formatting, stages, the greeting, the table, the deal, contact and activity forms, the delete dialog, the board's moves and totals, follow-ups, the timeline and the dashboard pieces.
- **End to end (Playwright with Chrome, `e2e/`):** 37 tests, one spec per success criterion. Every test fails on a console error or a request to another host. Axe finds no contrast failures on any page, form or dialog. `look.spec.ts` saves screenshots of the dashboard and pipeline to `test-results/screenshots/` for comparison with mockup B.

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

## Known limits

- The deals table's columns are tight at 1280px wide; below that, the page scrolls sideways, as the spec allows.
- A toast at the bottom right can briefly cover the last row's actions button. It goes after 6 seconds or when dismissed.
- pytest shows one deprecation warning from Starlette about `httpx`. It's harmless; the plan names `httpx`, so it's kept.

## Next

- Sign-in, several users and Supabase, then deploying to Render, as `docs/TECH_STACK.md` describes for later.

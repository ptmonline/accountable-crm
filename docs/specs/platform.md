# Spec: Platform

How Accountable runs, keeps its data and is set up with sample data. The code's structure and the tests are in `architecture.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

9. **No internet.** The three fonts are bundled with the app through `@fontsource` packages instead of loading from Google Fonts.
10. **Sample data and the calendar.** The sample data is dated relative to the day it's created, so charts, late deals and overdue follow-ups look right after every `npm run seed`. Data created weeks ago ages naturally, as real data would.

## Sample data

Created by `npm run seed`, and when the database file doesn't exist yet. Dates are relative to the day it runs.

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

The sample data is fixed in code rather than random, so it's the same every time.

## Persistence and commands

- The backend keeps the data in a SQLite file, `data/accountable.db` (git-ignored).
- Every change is saved by the time the request returns, so it survives a refresh and a restart.
- The light or dark mode is the one setting kept in the browser rather than the database (decision 12).
- `npm run dev` starts the backend (port 8000) and the frontend (port 5173) together, and prints the address to open.
- `npm run seed` empties the tables and refills them with the sample data, in place, so it works while the app is running.
- `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests against a database of their own (`data/test.db`), and fails if any fail or if the unit tests cover less than 80% of the frontend or backend code.
- `npm run check` runs the formatting, lint, complexity, type and secret checks, then `npm test`, and fails if any fail. `npm run check:quick` does the same without the end-to-end tests, and `npm run format` fixes the formatting.
- All of them work on Mac, Linux and Windows, with no internet connection once the dependencies are installed.

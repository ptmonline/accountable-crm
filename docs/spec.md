# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it behaves and how it looks. It's the authority on the product. Each change has its own intent and plan in `docs/changes/<branch name>/`, and a change that alters the product updates this spec in the same change. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`), except for colors, which use the black, white and yellow palette in decision 2.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

- **Users:** one salesperson, using it on their own computer every day. The rest of the sales team joins later.
- **Other systems:** none.
- **Running it:** one command starts it on Mac, Linux and Windows, with no internet connection needed once it's installed. Every change is kept across refreshes and restarts, and one command resets the data to the sample data.

## Decisions

These are settled choices about how the product behaves.

1. **Brand source.** The brand skill is the source for fonts, shapes and tone, and this spec copies the values it needs. Colors are the exception: see decision 2.
2. **Colors: black, white and yellow (an experiment).** The app uses only black, white, greys and a range of yellows, in place of the brand skill's palette. The brand skill still sets the fonts, the shapes of panels and the tone. The palette is in "Colors", and it follows these rules for readability:
   - Yellow is nearly invisible on white (1.3 to 1.8:1), so yellow is never used for text, thin lines or icons on white. It's used as a fill behind black text, as a mark on black, or as a large chart shape with a black label.
   - Small text is black or dark grey on white or yellow, or white or yellow on black. Every pairing is at least 4.5:1, in both light and dark mode, and the end-to-end tests check it with axe on every page in both modes.
   - In dark mode the same holds with light and dark swapped: yellow is never text or a thin line on the near-white `ink`, and small text on the dark page and panels is near-white, light grey or yellow.
   - Because the yellows are close to each other, a meaning never rests on the shade of yellow alone. Stages always carry their name, late deals carry a word and an icon, and chart shapes carry labels.
   - Nothing means "bad" through red or "good" through green. Late, overdue and loss are shown with black badges, icons and words, and change on the dashboard with an up or down arrow.
3. **Stage colors.** The four open stages run from light to strong yellow, so the board warms up as deals get closer to closing. Won is black, and Lost is light grey. Black with a yellow word means "late" or "overdue". In dark mode the yellows stay the same, Won is near-white with black text, Lost is a mid grey, and "late" and "overdue" are near-white with a black word (decision 11).
4. **Stage changes in the timeline** are their own kind of entry. They can't be edited or deleted, so the history stays honest, and they're deleted with their deal.
5. **Stage and probability changed in one save.** The probability the user typed wins. If only the stage changes, the deal takes the new stage's usual probability. The same goes for a close date typed in the same save as a move to Won or Lost: the typed date wins. The edit form sends only the fields that changed.
6. **Main contact.** The picker lists only contacts at the deal's organization. If the deal's organization changes, a main contact who doesn't belong to it is cleared. If a contact moves to another organization (or to none), they're cleared as main contact on deals at any other organization, and the contact form says so when the organization is changed.
7. **Board totals.** The board's header counts open deals only (New to Negotiation). The Won and Lost columns still show their own totals.
8. **Dates.** "Today", "late" and "overdue" use the computer's local date. Follow-up dates and close dates have no time. Activities record a date and time.
9. **No internet.** The three fonts are bundled with the app through `@fontsource` packages instead of loading from Google Fonts.
10. **Sample data and the calendar.** The sample data is dated relative to the day it's created, so charts, late deals and overdue follow-ups look right after every `npm run seed`. Data created weeks ago ages naturally, as real data would.
11. **Dark mode flips black, not yellow.** In dark mode the page and panels turn dark, and `ink` turns near-white. Anything that's black to stand out in light mode (the Won stage, late cards, the "Late" and "Overdue" badges, the Delete button, toasts) is drawn in `ink`, so it becomes near-white with black text and still stands out. Two things don't flip: the yellows, which stay fills behind black text, and the four light surfaces (the sidebar, the dashboard's revenue panel, the pipeline's summary strip and the follow-ups panel). Inside a light surface every token keeps its light value, so the surface and everything on it (the revenue chart and figures, the follow-up badges) look the same in both modes, and the sidebar and the revenue panel stay black.
12. **Light mode by default, remembered in the browser.** The app opens in light mode until the user switches. The choice is kept in the browser's local storage, not in the database, so `npm run seed` doesn't reset it and clearing the browser's site data does. The app doesn't follow the computer's own dark mode setting.

## Scope

**In:** the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, activities with follow-ups, automatic stage-change entries, sample data, persistence in a local SQLite file, light and dark mode, and the three npm commands.

**Not in the product yet:**

- sign-in, accounts and more than one user
- following the computer's own dark mode setting
- a phone layout
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags and custom fields
- changing the pipeline stages
- importing and exporting data
- a record of who did what, and access from beyond the computer it runs on

## Requirements

### Records and fields

| Record | Field | Type | Required | Notes |
|---|---|---|---|---|
| Organization | name | text | yes | |
| | website | text | | Shown as a link that opens in a new tab |
| | industry | text | | Free text, with existing values offered as suggestions |
| | notes | long text | | |
| Contact | name | text | yes | |
| | email | text | | Checked for a valid address if filled in |
| | phone | text | | |
| | job title | text | | |
| | organization | link | | |
| | status | lead, qualified or customer | yes | New contacts default to lead |
| Deal | name | text | yes | |
| | organization | link | yes | |
| | main contact | link | | Only contacts at the deal's organization |
| | stage | New, Qualified, Proposal, Negotiation, Won or Lost | yes | |
| | value | whole US dollars | yes | 0 or more |
| | probability | whole percent, 0 to 100 | yes | Set from the stage unless typed |
| | close date | date | | Expected while open, actual once Won or Lost |
| | position | number | yes | The card's place in its column. Not shown. |
| Activity | type | note, call or email | yes | |
| | contact | link | one of the two | |
| | deal | link | one of the two | |
| | description | long text | yes | |
| | occurred at | date and time | yes | Defaults to now |
| | follow-up date | date | | |
| | done | yes or no | | Only meaningful with a follow-up date |
| Stage change | deal | link | yes | Created by the app |
| | from stage, to stage | stage | yes | |
| | changed at | date and time | yes | |

Every record also has an id, a created time and an updated time.

### Stage rules

- **Usual probability:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **Moving to a stage:** the deal's probability becomes the new stage's usual probability, unless the probability was also changed in the same save (decision 5).
- **Moving to Won or Lost:** the close date becomes today, unless one was typed in the same save (decision 5). It can be edited afterwards.
- **Created as Won or Lost:** a new deal in Won or Lost with no close date closes today, as a move to those stages does.
- **Moving out of Won or Lost:** the close date stays as it is. The user can edit it.
- **Every change of stage** writes a stage-change entry, "Moved from Proposal to Negotiation", whether the change came from the board or the edit form.
- **Late:** a deal is late when it's in an open stage (New to Negotiation) and its close date is before today.
- **Expected revenue:** value × probability. For a list of deals, it's the sum over those deals.

### Deleting

Deleting always asks first. The dialog names the record and says, with counts, what happens to linked records. For example: "Delete Northwind Traders? Its 4 contacts will be kept with no organization. Its 3 deals and 11 activities linked only to them will be deleted."

| Deleting | Contacts | Deals | Activities | Stage changes |
|---|---|---|---|---|
| Organization | Kept, organization cleared | Deleted | Those linked only to its deals are deleted. Those also linked to a contact stay with the contact, without the deal. | Of its deals, deleted |
| Contact | | Kept, main contact cleared | Those linked only to the contact are deleted. Those also linked to a deal stay on the deal. | |
| Deal | | | Those linked only to the deal are deleted. Those also linked to a contact stay on the contact. | Deleted |
| Activity | | | That activity only | |

A delete happens in one database transaction.

### Tables

Organizations, Contacts and Deals each have a table with:

- a search box that matches any text column as you type, ignoring case
- sorting by clicking a column heading: ascending, then descending, then off
- an "Add" button that opens a form in a side panel
- edit and delete on each row, in an actions menu at the row's end
- a click on the row (outside the actions) to open the record's page
- a row count below the table, such as "28 deals"
- an empty state when nothing matches: "No deals match "acme"."

Columns:

- **Organizations:** name, industry, website, contacts (count), open deals (count), open pipeline (US$).
- **Contacts:** name, job title, organization, status, email, phone. Above the table: status filter chips for All, Lead, Qualified and Customer, each with its count.
- **Deals:** name, organization, main contact, stage, value, probability, expected revenue, close date. A late deal shows a "Late" badge (yellow text on black in light mode, black text on near-white in dark mode, with a clock icon) beside its close date, and its close date is in bold.

All records load into the table at once, and searching and sorting happen in the browser. That's fine at today's size of hundreds of records.

### Record pages

- **Organization:** its details with Edit and Delete, a contacts list, and a deals list with stage, value and close date. Each item links to its own page. "Add contact" and "Add deal" open forms with the organization already filled in.
- **Contact:** its details, its organization as a link, its deals as main contact, and its timeline.
- **Deal:** its details, organization and main contact as links, stage with a stage picker, value, probability, expected revenue and close date (with "Late" when late), and its timeline.

### Timeline and activities

- A contact's and a deal's pages have a timeline of activities and stage changes, newest first by when they happened.
- A contact's timeline shows its activities. A deal's timeline shows its activities and its stage changes.
- An activity linked to both a contact and a deal shows on both timelines, with a link to the other record.
- "Log activity" sits at the top of the timeline. Its form has the type, description, when it happened (defaulting to now), an optional follow-up date, and the other link, which is optional. On a deal, the contact picker suggests the deal's organization's contacts first.
- Each activity has Edit and Delete. An activity with a follow-up date has a "Done" checkbox.
- Stage-change entries show "Moved from Proposal to Negotiation" with the date. They have no Edit or Delete (decision 4).

### Pipeline

- Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- A card shows the deal's name, organization, value, probability and close date. A late card turns black (near-white in dark mode), with a "Late" badge (black text on yellow, with a clock icon) and its close date in bold.
- Clicking a card opens the deal's page.
- **Drag between columns:** the deal changes stage and takes that stage's probability. Moving to Won or Lost sets the close date to today. A stage-change entry is written.
- **Drag within a column:** the card moves to where it was dropped. It can be dropped anywhere, including above or below other cards, and it stays there after a refresh.
- **Optimistic update:** the card moves, and the totals change, as soon as it's dropped. If the save fails, the card goes back and a message says so.
- **Totals:** the board's header shows the count, total value and expected revenue of the open deals. Each column's header shows its count, total value and expected revenue.
- **Add a deal in a column:** an "Add deal" button at the foot of each column opens the deal form at that stage. The new card goes at the bottom of the column.
- **Drop target:** the column under the pointer, including the empty space below its cards, so a card dropped below the last card lands in that column.
- Drag also works with the keyboard: space picks up a card, each arrow press moves it to the next drop target, and space drops it. Enter opens the deal.

**Positions:** each deal has a `position` within its stage. A drop sends the deal's new stage and the ids of the cards above and below where it landed, and the backend sets a position between theirs. Positions are fractional numbers. When the gap between two positions gets too small, the backend renumbers that column. Cards are ordered by position, and only by position.

### Dashboard

From top to bottom:

1. **Headline figures:**
   - revenue won over the past 12 months (US$), the largest figure on the page
   - revenue won this month (US$), with the change from last month
   - open pipeline value (US$) with the open deal count
   - expected revenue of open deals (US$)
   - win rate over the past 12 months: won ÷ (won + lost), by count
2. **Revenue won by month:** a line chart of revenue won per month for the past 12 months, by close date. It sits with the first two figures, as one panel.
3. **Deals won by month:** a bar chart of the number of deals won per month for the past 12 months.
4. **Sales funnel:** one horizontal band per open stage plus Won, in stage order, sized by the total value in that stage. Each band shows its stage, deal count and value. The Won band counts deals won in the past 12 months, like the headline figure. Lost isn't part of the funnel.
5. **Pipeline by stage:** a stacked bar of the open pipeline's value by stage, with expected revenue beside it.
6. **Follow-ups:** open follow-ups (not done) in two groups, Overdue (before today, each date in a black "Overdue" badge with yellow text) and Coming up (today and the next 14 days). Each row shows the date, the activity, and the contact or deal as a link, with a "Done" checkbox that removes it from the list.
7. **Recent activity:** the 10 newest activities and stage changes across all records, each with its record as a link.

The figures come from the backend, which works them out from the database on every request. The dashboard reloads its figures when it's opened, so a deal marked Won or a new follow-up shows up there next time.

### Light and dark mode

- A "Dark mode" switch sits at the foot of the sidebar, so it's on every page. Turning it on switches the whole app to dark mode at once, without a reload: every section, record page, chart, side panel, dialog, menu, tooltip and toast.
- The app opens in light mode until the user turns the switch on, and then remembers the choice (decision 12). A reload, a new tab or a restart opens in the mode last chosen.
- The saved mode is applied before the page first draws, so a user in dark mode never sees a flash of light mode.
- The switch is a real switch for keyboards and screen readers: it's focusable, Space toggles it, and it announces "Dark mode, on" or "off".
- The browser's own controls follow the mode too: in dark mode the date picker, the list that opens from a drop-down, checkboxes and scrollbars are drawn dark. On the four light surfaces (decision 11) they stay light.
- Light mode looks exactly as it did before dark mode existed, apart from the switch.

### Money, numbers and dates

- Money is always shown with its currency, as `US$ 48,500` in tables and cards. Large figures on the dashboard tiles may be shortened to `US$ 1.2M`, with the full value in a tooltip.
- Values are whole dollars, stored as integers.
- Numbers, money and dates use JetBrains Mono, with tabular figures so columns line up.
- Dates show as `12 Mar 2026`, and dates and times as `12 Mar 2026, 14:30`.

### Validation and errors

- Forms check required fields and formats before saving and show the message under the field, such as "Enter a name".
- The backend checks the same rules and answers 422 with the field and message, which the form shows the same way.
- A failed request shows a short message in a toast at the bottom right, such as "Couldn't save the deal. Try again."
- Nothing throws an uncaught error in the browser's console in normal use.

### Sample data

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

### Persistence and commands

- The backend keeps the data in a SQLite file, `data/accountable.db` (git-ignored).
- Every change is saved by the time the request returns, so it survives a refresh and a restart.
- The light or dark mode is the one setting kept in the browser rather than the database (decision 12).
- `npm run dev` starts the backend (port 8000) and the frontend (port 5173) together, and prints the address to open.
- `npm run seed` empties the tables and refills them with the sample data, in place, so it works while the app is running.
- `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests against a database of their own (`data/test.db`), and fails if any fail or if the unit tests cover less than 80% of the frontend or backend code.
- `npm run check` runs the formatting, lint, complexity, type and secret checks, then `npm test`, and fails if any fail. `npm run check:quick` does the same without the end-to-end tests, and `npm run format` fixes the formatting.
- All of them work on Mac, Linux and Windows, with no internet connection once the dependencies are installed.

## Architecture

### Backend (`backend/`)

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

### Frontend (`frontend/`)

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
- **Colors live only in `frontend/src/styles/tokens.css`,** as CSS variables. Light mode's values sit on `:root`, and dark mode's on `:root[data-theme="dark"]`, overriding only the tokens that change. The `light-surface` class gives an element and everything inside it the light values again, for the four light surfaces in decision 11. Components, stage colors and Recharts charts all use `var(--token)`, with no color values of their own, so they follow the mode with no code of their own.
- **The mode** is the `data-theme` attribute on `<html>`, `light` or `dark`, saved in local storage under `accountable-theme`. A small inline script in `index.html` reads it and sets the attribute before the app loads (so there's no flash), and the sidebar switch changes both. Anything other than `dark` in storage, or storage that can't be read, means light mode.

### Tests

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

## Design

### Principles

Bold and confident, with the numbers that matter in front. Content sits on white panels on a warm off-white page, with a black sidebar. A large black panel opens the dashboard with the revenue story in yellow, and solid yellow marks what needs doing now. Elsewhere black and white do the work, and yellow marks the main action, the stages and the charts. There are no gradients.

Dark mode is the same design with the lights turned down, following the brand skill's dark surfaces: black panels and cards on a dark grey page, with near-white text. The yellows don't change, the sidebar and the revenue panel stay black, and what was black for emphasis turns near-white (decision 11). Dark mode has no mockup of its own: it follows mockup B through the tokens below.

### Chosen mockup

**Mockup B, Signal** (`docs/mockups/mockup-b-signal.html`, screenshot beside it), chosen on 27 November 2026 over A (Ledger) and C (Paper). The build follows its layout and look, as described in "Layout" and "Screens", with these differences from the mockup:

- **No name in the greeting.** There are no accounts, so the dashboard's title is "Good morning", "Good afternoon" or "Good evening" by the time of day, with no name, and the sidebar has no user chip.
- **The pipeline-by-stage legend keeps each stage's expected revenue,** which the mockup hid, as the requirements ask.
- **The mockup's data is made up.** The real figures come from the sample data.

What B brings, compared with the other two:

- Revenue won is the headline, large and in yellow on black, so how sales are going reads at a glance.
- Follow-ups sit in a solid yellow panel, so the day's to-dos are hard to miss.
- Pipeline column headers are filled with their stage color, so the board reads left to right from pale to strong.
- Late deals turn into black cards, which stand out on the board without any red.

### Typography

| Use | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28px, 600 |
| Section heading | Instrument Sans | 18px, 600 |
| Body, labels, table text | Instrument Sans | 14px, 400 and 500 |
| Small labels, column headings | Instrument Sans | 12px, 500, uppercase, 0.04em tracking |
| Dashboard figures | JetBrains Mono | 32px, 500 |
| Money, numbers, dates, ids | JetBrains Mono | 13 to 14px, tabular figures |
| Accent (the empty dashboard greeting, the tagline in the sidebar) | Instrument Serif | 20px, italic |

### Colors

Every color is a token, and every token has a light and a dark value. Tokens marked "same" don't change with the mode.

| Token | Light | Dark | Use |
|---|---|---|---|
| `page` | `#F4F4F2` | `#2A2A29` | Page background |
| `panel` | `#FFFFFF` | `#0A0A0A` | Panels, cards, tables, side panels, dialogs, menus |
| `ink` | `#0A0A0A` black | `#F4F4F2` near-white | Text and icons, the Won stage, late cards, the "Late" and "Overdue" badges, the Delete button, toasts, focus rings |
| `on-ink` | `#FFFFFF` | `#0A0A0A` | Text and icons on an `ink` fill |
| `on-ink-muted` | `#D4D4D4` | `#5E5E5E` | Secondary text on an `ink` fill, such as a late card's details (13:1 on black; 5.9:1 on near-white) |
| `on-ink-accent` | `#FFD21F` | `#0A0A0A` | The word and icon on "Late" and "Overdue" badges |
| `ink-soft` | `#262626` | `#D4D4D4` | Hover on `ink` buttons |
| `ink-muted` | `#5E5E5E` | `#A3A3A3` | Secondary text (light: 5.9:1 on the page, 6.5:1 on white; dark: 5.7:1 on the page, 7.8:1 on panels) |
| `line` | `ink` at 10% | `ink` at 12% | Table row dividers and input outlines only |
| `line-strong` | `ink` at 18% | `ink` at 20% | Dividers on the yellow follow-ups panel |
| `night` | `#0A0A0A` | same | The sidebar and the dashboard's revenue panel |
| `night-soft` | `#262626` | same | The expected revenue and win rate blocks in the revenue panel, the dark mode switch's track when off |
| `white` | `#FFFFFF` | same | Text on `night` and `night-soft` |
| `on-night-line`, `on-night-cursor` | white at 10% and 35% | same | The revenue chart's grid lines and hover line |
| `yellow-tint` | `yellow-300` at 16% | same | The current page in the sidebar |
| `grey-400` | `#A3A3A3` | `#5E5E5E` | Disabled controls, chart grid lines. Never for text. |
| `grey-200` | `#D4D4D4` | `#4A4A4A` | The Lost stage, done follow-ups |
| `grey-100` | `#E8E8E8` | `#3A3A39` | Secondary buttons, the skeleton while loading |
| `yellow-50` | `#FFF8DB` | `#2E2708` | Row hover, the selected row, highlights |
| `yellow-100` | `#FFEFA8` | same | The New stage, the lead status, "coming up" badges |
| `yellow-200` | `#FFE066` | same | The Qualified stage, the area under the line chart |
| `yellow-300` | `#FFD21F` | same | Main buttons, the current page in the sidebar, the dark mode switch when on, the Proposal stage, the qualified status, chart bars |
| `yellow-400` | `#F5B800` | same | The Negotiation stage, hover on main buttons |
| `yellow-600` | `#A67A00` | `#FFD21F` | Yellow chart marks that must show on panels (3.9:1 on white, 13.7:1 on black), such as points and thin bars |
| `yellow-700` | `#8A6400` | `#FFD21F` | The rare yellow-toned text (5.4:1 on white; 9.9:1 on the dark page, 13.7:1 on dark panels) |
| `on-yellow` | `#0A0A0A` | same | Text and icons on any yellow fill |
| `scrim` | `#0A0A0A` at 32% | `#000000` at 60% | Behind side panels and dialogs |
| `grid` | `grey-400` at 40% | `#5E5E5E` at 60% | Chart axis and grid lines on panels |
| `shadow`, `shadow-hover`, `shadow-lift`, `shadow-side` | black at 6 to 18% | black at 40 to 60% | Panels, a hovered card, a dragged card or tooltip, the side panel |

Text on fills, light mode:

| Fill | Text | Contrast |
|---|---|---|
| `panel` or `page` | `ink`, or `ink-muted` | 18 to 20:1, or 5.9 to 6.5:1 |
| Any yellow from 50 to 400 | `ink` | 11 to 18.6:1 |
| `ink` (black) | `on-ink` (white), or `on-ink-accent` (`yellow-300`) | 19.8:1, or 13.7:1 |
| `grey-200` or `grey-100` | `ink` | 13 to 16:1 |

Text on fills, dark mode:

| Fill | Text | Contrast |
|---|---|---|
| `panel` (black) or `page` (dark grey) | `ink`, or `ink-muted` | 13.1 to 18:1, or 5.7 to 7.8:1 |
| `yellow-50` (dark tint) | `ink`, or `ink-muted` | 13.5:1, or 5.9:1 |
| `yellow-100` to `yellow-400` | `on-yellow` (black) | 11 to 18.6:1 |
| `ink` (near-white) | `on-ink` and `on-ink-accent` (both black) | 18:1 |
| `grey-200` or `grey-100` | `ink` only, never `ink-muted` | 8 to 10.3:1 |

In both modes, `night` and `night-soft` carry `white`, `yellow-300`, `grey-200` or `grey-400` text (at least 6:1), because they're light surfaces and keep the light values.

Stages, from New to Lost: `yellow-100`, `yellow-200`, `yellow-300`, `yellow-400`, all with `on-yellow` text, then `ink` with `on-ink` text, and `grey-200` with `ink` text (decision 3). Stage badges always show the stage's name.

Contact statuses: lead on `yellow-100`, qualified on `yellow-300`, both with `on-yellow` text, and customer in `ink` with `on-ink` text.

Charts:
- **Revenue won by month (line):** in the `night` panel, a 3px `yellow-300` line with `yellow-300` points ringed in black, over a flat `yellow-300` area at 14% opacity. The current month's point is larger and labelled with its value. Grid lines are `on-night-line`, and axis labels `grey-400`. It's the same in both modes.
- **Deals won by month (bars):** `ink` bars with `ink` value labels above them, and the current month in `yellow-300`. Every bar has its count above it, so the yellow bar needs no contrast against the panel to be read. In dark mode the bars are near-white.
- **Funnel and pipeline by stage:** the stage fills, each segment labelled in its stage's text color, with 2px gaps in `panel` between segments so neighbouring yellows stay apart.
- **Two series compared:** `ink` and `yellow-300`.
- **Grid lines** on panels are `grey-400` at 40%, axis labels `ink-muted`, and the hover band behind a bar `yellow-50`.
- **Tooltips** are `ink` with `on-ink` text and the figure in `on-ink-accent`, so they flip with the mode: black with white text and a yellow figure in light mode, near-white with black text in dark mode. On the revenue panel they stay black.

### Shapes and spacing

- Panels and cards: 12px radius, `panel`, no outline. In light mode a soft shadow (`0 1px 2px` black at 6%) separates them from the page. In dark mode the black panels stand apart from the dark grey page on their own, and shadows are black at 40%, so a dragged card and a side panel still lift. There are no one-edge borders and no rule along the top of the page.
- Buttons and inputs: 8px radius, 36px tall.
- Badges: 6px radius, 12px text.
- An 8px spacing grid. Panels have 24px of padding, and the page has 32px.
- Focus rings: 2px `ink` with a 2px `panel` gap (black with a white gap in light mode, near-white with a black gap in dark mode), and 2px `yellow-300` in the sidebar and the revenue panel, visible on every focusable element.

### Layout

- A fixed left sidebar, 232px wide, in `night` in both modes:
  - the Accountable wordmark in white, with a short tagline in Instrument Serif beneath it
  - links to the five sections with icons, in white, the current one in `yellow-300` text on a `yellow-300` tint at 16%
  - at its foot, the "Dark mode" switch: a moon icon and the label in white, and a small track that's `night-soft` with a white knob when off, and `yellow-300` with a black knob when on
- The main area: a page header with the title and the page's main action on the right, then the page's content.
- Designed for widths from 1280px to 1920px. Below 1280px, it still works, with the content scrolling sideways where needed.

### Screens

- **Dashboard:**
  - a header with the greeting, and under it today's date and how many follow-ups are overdue, such as "Friday 27 November 2026 · 3 follow-ups overdue"
  - a `night` panel, 16px radius, across the full width, the same in both modes:
    - on the left, "Revenue won, past 12 months" in Instrument Serif, the total in 52px `yellow-300` JetBrains Mono, this month's revenue and its change below, and the line chart
    - on the right, three stacked figure blocks: open pipeline on `yellow-300` with black text, then expected revenue and win rate on `night-soft` with white figures and `grey-400` labels
  - then three panels in a row: deals won by month, the sales funnel, and the open pipeline by stage
  - then follow-ups, in a `yellow-300` panel with white "Coming up" badges and black "Overdue" badges with `yellow-300` text, the same in both modes because it's a light surface, beside recent activity in a `panel`
- **Tables:** a toolbar with the search box on the left and the Add button on the right, and on Contacts the status chips. Then the table in a `panel`, with:
  - sticky column headings
  - a `yellow-50` tint on hover
  - money and numbers right-aligned in JetBrains Mono
- **Record pages:**
  - a header with the record's name, its key badge (status or stage) and Edit and Delete
  - below it, a details panel on the left (about one third) and the linked records and the timeline on the right
- **Timeline:**
  - a vertical list with an icon per type: note, call, email, or an arrow for a stage change
  - the description, when it happened, and the linked record
  - follow-ups show their date as a badge: `ink` with `on-ink-accent` text and "Overdue" when overdue (black with yellow text in light mode, near-white with black text in dark mode), `yellow-100` with black text when coming up, and `grey-200` with `ink` text, struck through, when done
- **Pipeline:**
  - a `night` header strip with the open deals' count, total value and expected revenue, the figures in `yellow-300`, the same in both modes
  - six columns that scroll sideways if needed. Each column's header is a 12px-radius block filled with its stage color (Won in `ink` with `on-ink` text), with its name, count, total and expected revenue. The cards sit below it on the page background, with no panel behind them.
  - `panel` cards, 12px radius. A late card is `ink` with `on-ink` text, details in `on-ink-muted` (black with white text in light mode, near-white with black text in dark mode), and a `yellow-300` "Late" badge with black text.
  - cards lift with a shadow while dragged, and a drop placeholder shows where the card will land
  - "Add deal" at the foot of each open column, as a `panel` button
- **Forms:**
  - a side panel from the right, 480px wide, with labelled fields
  - required fields marked
  - Save (`yellow-300` with black text) and Cancel (`grey-100` with `ink` text)
  - in `panel`, over the `scrim`
- **Delete dialog:** a centred dialog in `panel` over the `scrim`, with the consequences in plain words, Cancel, and an `ink` "Delete" button with `on-ink` text and a warning icon (black with white text in light mode, near-white with black text in dark mode).
- **Toasts:** `ink` with `on-ink` text, at the bottom right.

### Tone

Plain business English with short labels, such as "Add deal", "Log activity", "Mark done" and "Delete organization". No jargon and no exclamation marks. Empty states say what's missing and what to do: "No activities yet. Log a call, email or note to start the timeline."

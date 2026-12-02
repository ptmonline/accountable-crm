# Spec: Design

How Accountable looks, in light and dark mode. How the mode is chosen and applied is in `theme.md`, what the sign-in screen and the user menu do is in `access.md`, and what search does is in `search.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

1. **Brand source.** The brand skill is the source for fonts, shapes and tone, and this spec copies the values it needs. Colors are the exception: see decision 2.
2. **Colors: black, white and yellow (an experiment).** The app uses only black, white, greys and a range of yellows, in place of the brand skill's palette. The brand skill still sets the fonts, the shapes of panels and the tone. The palette is in "Colors", and it follows these rules for readability:
   - Yellow is nearly invisible on white (1.3 to 1.8:1), so yellow is never used for text, thin lines or icons on white. It's used as a fill behind black text, as a mark on black, or as a large chart shape with a black label.
   - Small text is black or dark grey on white or yellow, or white or yellow on black. Every pairing is at least 4.5:1, in both light and dark mode, and the end-to-end tests check it with axe on every page in both modes.
   - In dark mode the same holds with light and dark swapped: yellow is never text or a thin line on the near-white `ink`, and small text on the dark page and panels is near-white, light grey or yellow.
   - Because the yellows are close to each other, a meaning never rests on the shade of yellow alone. Stages always carry their name, late deals carry a word and an icon, and chart shapes carry labels.
   - Nothing means "bad" through red or "good" through green. Late, overdue and loss are shown with black badges, icons and words, and change on the dashboard with an up or down arrow.
3. **Stage colors.** The four open stages run from light to strong yellow, so the board warms up as deals get closer to closing. Won is black, and Lost is light grey. Black with a yellow word means "late" or "overdue". In dark mode the yellows stay the same, Won is near-white with black text, Lost is a mid grey, and "late" and "overdue" are near-white with a black word (decision 11).

## Principles

Bold and confident, with the numbers that matter in front. Content sits on white panels on a warm off-white page, with a black sidebar. A large black panel opens the dashboard with the revenue story in yellow, and solid yellow marks what needs doing now. Elsewhere black and white do the work, and yellow marks the main action, the stages and the charts. There are no gradients.

Dark mode is the same design with the lights turned down, following the brand skill's dark surfaces: black panels and cards on a dark grey page, with near-white text. The yellows don't change, the sidebar and the revenue panel stay black, and what was black for emphasis turns near-white (decision 11). Dark mode has no mockup of its own: it follows mockup B through the tokens below.

## Chosen mockup

**Mockup B, Signal** (`docs/mockups/mockup-b-signal.html`, screenshot beside it), chosen on 27 November 2026 over A (Ledger) and C (Paper). The build follows its layout and look, as described in "Layout" and "Screens", with these differences from the mockup:

- **No name in the greeting.** The dashboard's title is "Good morning", "Good afternoon" or "Good evening" by the time of day, with no name. The mockup's user chip in the sidebar is replaced by the initials and their menu on the right of the top bar.
- **A top bar** above every page holds the search box and the user menu, which the mockup doesn't have.
- **The pipeline-by-stage legend keeps each stage's expected revenue,** which the mockup hid, as the requirements ask.
- **The mockup's data is made up.** The real figures come from the sample data.

What B brings, compared with the other two:

- Revenue won is the headline, large and in yellow on black, so how sales are going reads at a glance.
- Follow-ups sit in a solid yellow panel, so the day's to-dos are hard to miss.
- Pipeline column headers are filled with their stage color, so the board reads left to right from pale to strong.
- Late deals turn into black cards, which stand out on the board without any red.

## Typography

| Use | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28px, 600 |
| Section heading | Instrument Sans | 18px, 600 |
| Body, labels, table text | Instrument Sans | 14px, 400 and 500 |
| Small labels, column headings | Instrument Sans | 12px, 500, uppercase, 0.04em tracking |
| Dashboard figures | JetBrains Mono | 32px, 500 |
| Money, numbers, dates, ids | JetBrains Mono | 13 to 14px, tabular figures |
| Accent (the empty dashboard greeting, the tagline in the sidebar) | Instrument Serif | 20px, italic |

## Colors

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
| `night-soft` | `#262626` | same | The expected revenue and win rate blocks in the revenue panel |
| `white` | `#FFFFFF` | same | Text on `night` and `night-soft` |
| `on-night-line`, `on-night-cursor` | white at 10% and 35% | same | The revenue chart's grid lines and hover line |
| `yellow-tint` | `yellow-300` at 16% | same | The current page in the sidebar |
| `grey-400` | `#A3A3A3` | `#5E5E5E` | Disabled controls, chart grid lines. Never for text. |
| `grey-200` | `#D4D4D4` | `#4A4A4A` | The Lost stage, done follow-ups |
| `grey-100` | `#E8E8E8` | `#3A3A39` | Secondary buttons, the skeleton while loading |
| `yellow-50` | `#FFF8DB` | `#2E2708` | Row hover, the selected row, the highlighted search result, highlights |
| `yellow-100` | `#FFEFA8` | same | The New stage, the lead status, "coming up" badges |
| `yellow-200` | `#FFE066` | same | The Qualified stage, the area under the line chart |
| `yellow-300` | `#FFD21F` | same | Main buttons, the current page in the sidebar, the initials in the top bar, the Proposal stage, the qualified status, chart bars |
| `yellow-400` | `#F5B800` | same | The Negotiation stage, hover on main buttons and on the initials |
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

## Shapes and spacing

- Panels and cards: 12px radius, `panel`, no outline. In light mode a soft shadow (`0 1px 2px` black at 6%) separates them from the page. In dark mode the black panels stand apart from the dark grey page on their own, and shadows are black at 40%, so a dragged card and a side panel still lift. There are no one-edge borders and no rule along the top of the page.
- Buttons and inputs: 8px radius, 36px tall.
- Badges: 6px radius, 12px text.
- An 8px spacing grid. Panels have 24px of padding, and the page has 32px.
- Focus rings: 2px `ink` with a 2px `panel` gap (black with a white gap in light mode, near-white with a black gap in dark mode), and 2px `yellow-300` in the sidebar and the revenue panel, visible on every focusable element.

## Layout

- A fixed left sidebar, 232px wide, in `night` in both modes:
  - the Accountable wordmark in white, with a short tagline in Instrument Serif beneath it
  - links to the five sections with icons, in white, the current one in `yellow-300` text on a `yellow-300` tint at 16%
  - nothing at its foot: the theme moved to the user menu
- The main area: the top bar, then a page header with the title and the page's main action on the right, then the page's content.
- The top bar: 56px tall, on the `page` background with no panel, outline or line under it, across the main area with the page's 32px side padding. The search box is on the left, 400px wide, and the initials on the right.
- Designed for widths from 1280px to 1920px. Below 1280px, it still works, with the content scrolling sideways where needed.

## Screens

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
  - at the foot of the details panel, "Added by" and "Last changed by" with their dates, in 13px `ink-muted`, the dates in JetBrains Mono
- **Timeline:**
  - a vertical list with an icon per type: note, call, email, or an arrow for a stage change
  - the description, when it happened, who added it (`ink-muted`), and the linked record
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
- **Sign-in screen:** no sidebar or top bar. A single `panel`, 400px wide with 32px of padding, centred on the `page` background, following the theme. In it, from the top:
  - the mark (the `yellow-300` square with a black "A", as in the sidebar) and the Accountable wordmark in `ink`, with the tagline beneath in Instrument Serif in `ink-muted`
  - the page title "Sign in", 28px
  - the Email and Password fields, as in the forms
  - a full-width "Sign in" button, `yellow-300` with black text, showing "Signing in…" and disabled while it waits
  - a failed sign-in's message under the button, in `ink` with a warning icon
  - "No account? Ask whoever runs Accountable to add you." in 13px `ink-muted`
- **Search box:** a `panel` input, 36px tall with an 8px radius, a search icon on the left in `ink-muted`, and the placeholder in `ink-muted`. The focus ring is the usual one.
- **Search results:** a dropdown the width of the box (at least 400px), in `panel` with a 12px radius and `shadow-lift`, up to 480px tall and scrolling beyond that. Group headings are small labels (12px, uppercase) in `ink-muted`. Each result is one row, 40px tall: the name in `ink` with the matching part in 600 weight, and its details after it in `ink-muted`; a deal adds its stage badge on the right. The highlighted result has a `yellow-50` fill. "Nothing matches" and errors show as one line of `ink-muted` text.
- **Initials and the user menu:** the initials in a 32px circle of `yellow-300` with black 13px 600 letters, as a button, turning `yellow-400` on hover. The menu opens below it, aligned to the right, in `panel` with a 12px radius and `shadow-lift`, like the rows' actions menus: the name in 14px 600 `ink` and the email in 13px `ink-muted` at the top, a divider in `line`, the small label "Theme" (12px, uppercase, `ink-muted`) with Light, Dark and System as radio items (a sun, moon and monitor icon each, and a check beside the current one), another divider, and "Sign out" with a sign-out icon. The highlighted item has a `yellow-50` fill. With no display name, the email alone sits at the top.

## Tone

Plain business English with short labels, such as "Add deal", "Log activity", "Mark done" and "Delete organization". No jargon and no exclamation marks. Empty states say what's missing and what to do: "No activities yet. Log a call, email or note to start the timeline."

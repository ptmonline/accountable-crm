# Plan: dark mode

How to build the change in `intent.md`, to the spec as it now stands in `docs/spec.md` (decisions 11 and 12, "Light and dark mode", "Colors"). No new dependencies: CSS variables, `localStorage` and Playwright's own screenshots cover everything.

## Files that change

### Tokens and the mode

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | Add the new tokens with today's light values: `on-ink`, `on-ink-muted`, `on-ink-accent`, `night`, `night-soft`, `night-muted`, `white`, `on-yellow`, `scrim`, and shadow tokens for panels, cards, a dragged card and the side panel. Make `line` and `stage-*` refer to tokens. Add a `:root[data-theme="dark"]` block that overrides only the tokens whose dark value differs. |
| `frontend/index.html` | A short inline script in `<head>` that reads `accountable-theme` from `localStorage` and sets `data-theme` on `<html>` before anything draws. It falls back to `light` if storage can't be read. |
| `frontend/src/lib/theme.ts` (new) | `readTheme()`, `saveTheme()` and `applyTheme()`: the storage key, the `light` / `dark` type, and the same fallback as the inline script. |
| `frontend/src/lib/useTheme.ts` (new) | A hook that holds the current mode, starting from the attribute the inline script set, and changes it through `theme.ts`. |

### Colors moved into tokens

Today these files have color values of their own, so they wouldn't follow the mode. Each one switches to `var(--token)` with no change to light mode.

| File | What's hard-coded today | Becomes |
|---|---|---|
| `frontend/src/lib/stages.ts` | `STAGE_COLORS` as hex | `var(--stage-*)`, with text in `var(--on-yellow)`, `var(--on-ink)` or `var(--ink)` |
| `frontend/src/dashboard/HeroPanel.tsx` | `YELLOW`, `INK`, `GREY_400`, white grid lines and cursor | `night`, `night-muted`, `white` and `yellow-300` tokens, so the panel stays the same in both modes |
| `frontend/src/dashboard/DealsWonBars.tsx` | Bar, label, axis, grid and cursor colors | `ink`, `ink-muted`, `grey-400`, `yellow-50` and `yellow-300` |
| `frontend/src/components/Badges.tsx` | `#fff` on the customer badge | `var(--on-ink)` |
| `frontend/src/components/Badges.module.css` | Late and Overdue badges in `ink` with yellow text | `on-ink-accent`. In the follow-ups panel, Overdue uses `night`. |
| `frontend/src/components/Sidebar.module.css` | `ink` background, `#fff` text, the yellow tint as rgba | `night`, `white`, and `yellow-300` mixed to 16% |
| `frontend/src/dashboard/Dashboard.module.css` | `#fff` text, an rgba border, the revenue panel and figure blocks on `ink` and `ink-soft` | `night`, `night-soft`, `white`, `night-muted`, and `line` for the border |
| `frontend/src/pipeline/Pipeline.module.css` | `#fff` text in four places, an rgba shadow, the header strip and late card on `ink` | the header strip on `night`, the late card on `ink` with `on-ink` and `on-ink-muted`, shadow tokens |
| `frontend/src/pipeline/Column.tsx` | the `btn-white` "Add deal" button | a `panel` button |
| `frontend/src/styles/global.css` | `#fff` on the black button, `.btn-white`, focus ring | `on-ink`, `panel`, and the focus ring in `ink` with a `panel` gap (already the case) |
| `frontend/src/components/Toast.module.css` | `#fff` text in two places | `on-ink` |
| `frontend/src/components/Form.module.css` | `#fff` in one place | `on-ink` |
| `frontend/src/pages/Pages.module.css` | `#fff` in one place | `on-ink` |
| `frontend/src/components/SidePanel.module.css`, `ConfirmDelete.module.css`, `Timeline.module.css` | scrim and shadow as rgba | `scrim` and the shadow tokens |

Every other `var(--ink)` in the CSS (46 places) gets a quick check, one at a time, against one question: does this mean "text", or "black to stand out", or "the black of the sidebar or the revenue panel"? The first two stay `ink` and the third becomes `night`. A wrong answer looks identical in light mode, and only shows in dark mode.

### The switch

| File | Change |
|---|---|
| `frontend/src/components/ThemeSwitch.tsx` (new) | A `role="switch"` button labelled "Dark mode" with `aria-checked`, a moon icon, and the track and knob from the spec |
| `frontend/src/components/ThemeSwitch.module.css` (new) | The switch's look, using `night-soft`, `white`, `yellow-300` and `night` |
| `frontend/src/components/Icon.tsx` | Add a `moon` icon in the same line style as the others |
| `frontend/src/components/Sidebar.tsx`, `Sidebar.module.css` | The switch at the foot of the sidebar |

### Tests

| File | Change |
|---|---|
| `frontend/src/lib/theme.test.ts` (new) | See "Proof" |
| `frontend/src/components/ThemeSwitch.test.tsx` (new) | See "Proof" |
| `frontend/src/styles/tokens.test.ts` (new) | Guards "colors in one place". See "Proof". |
| `frontend/src/lib/stages.test.ts` | Asserts stage token names instead of hex |
| `frontend/src/components/Badges.test.tsx` | Asserts the customer badge uses the `ink` / `on-ink` tokens instead of hex |
| `e2e/fixtures.ts` | A `useDarkMode(page)` helper that sets `accountable-theme` before the page loads |
| `e2e/theme.spec.ts` (new) | The switch, the reload, and no flash |
| `e2e/look.spec.ts` | The axe checks run in both modes, and screenshots are taken in both modes |
| `e2e/pipeline.spec.ts` | The late-card test gains a dark-mode case |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (new) | The four screenshots from success criterion 4 |
| `docs/STATUS.md` | Dark mode done |
| `docs/spec.md` | Only if the build finds something the spec got wrong. The spec was updated in `9e30da1`. |

The backend doesn't change.

## Order of work

Each phase ends with `npm run check:quick` passing. Phases 1 and 2 also end with the light-mode comparison from phase 0 showing no difference.

### Phase 0: a light-mode baseline

1. Write a temporary Playwright spec, `e2e/light-baseline.spec.ts`. It uses `toHaveScreenshot` on every page in `look.spec.ts`'s list, plus the open deal form, the delete dialog, a toast and a hovered table row.
2. Record the baseline on `main`'s code before any change. Run the spec again after each phase to prove that light mode hasn't moved.
3. The spec and its snapshots are never committed. They depend on the machine's font rendering, so they'd fail in CI on another platform. Delete them at the end of phase 4.

### Phase 1: every color through tokens, light mode unchanged

1. Add the new tokens to `tokens.css` with their light values.
2. Move every hard-coded color in the table above into a token.
3. Go through each `var(--ink)` and split off the `night` uses (sidebar, revenue panel, pipeline header strip, follow-ups Overdue badge).
4. Check that Recharts draws `var(--token)` colors on the dashboard in the browser before converting the other charts (see "Risks").
5. Update `stages.test.ts` and `Badges.test.tsx`, and add `tokens.test.ts`.
6. Compare with the phase 0 baseline: no difference.

### Phase 2: dark values and the mode, no switch yet

1. Add `theme.ts` and its tests.
2. Add the inline script to `index.html`.
3. Add the `:root[data-theme="dark"]` block with the dark values from the spec's "Colors" table.
4. Set the mode by hand (`localStorage.setItem("accountable-theme", "dark")`) and go through every page, form, dialog, menu, tooltip and toast in dark mode. Fix anything that doesn't follow the mode, by changing tokens, not by adding dark-only rules in component CSS.
5. Run axe on every page in dark mode by hand and fix any failure.
6. Compare with the phase 0 baseline: no difference.

### Phase 3: the switch

1. Add the `moon` icon, `useTheme`, `ThemeSwitch` and its tests.
2. Put the switch at the foot of the sidebar.
3. Check it with the keyboard and with VoiceOver: Tab to it, Space toggles it, and it's announced as "Dark mode, switch, off".
4. Compare with the phase 0 baseline. The only expected difference is the switch in the sidebar. Accept the new baseline for the sidebar after looking at it.

### Phase 4: end-to-end tests, screenshots and docs

1. Add `useDarkMode` to `fixtures.ts` and write `theme.spec.ts`.
2. Run the axe loop and the forms-and-dialog check in `look.spec.ts` in both modes, and add the dark case to the late-card test.
3. Extend the existing screenshot test in `look.spec.ts` to take the dashboard and the pipeline in both modes. Copy the four images to `docs/changes/dark-mode/`.
4. Look at the four screenshots for the fills the spec flags as low-contrast: panels on the page, the Lost header, Cancel buttons, and the Late badge on a late card.
5. Delete `e2e/light-baseline.spec.ts` and its snapshots.
6. Update `docs/STATUS.md`.
7. Run `npm run check`, and fix whatever it finds.

## Risks

- **Light mode drifts during the token move.** The intent says light mode looks exactly as it does today, and phase 1 touches almost every stylesheet. A `var(--ink)` that should have become `night` looks the same in light mode and only goes wrong in dark mode. Both mistakes are caught: the phase 0 pixel comparison catches light-mode drift, and the phase 2 walk-through in dark mode catches the wrong token.
- **Recharts and CSS variables.** Recharts passes colors through as SVG attributes (`fill="var(--ink)"`), which Chrome resolves. If one part of a chart (a tooltip cursor, an active dot) copies or computes a color instead, it won't follow the mode. Phase 1 step 4 checks this on one chart first. The fallback is a small hook that reads the token with `getComputedStyle` and re-renders when the mode changes. It still keeps the value in `tokens.css`, but it's a second way of reading colors, so it's used only if needed.
- **axe doesn't check everything.** It checks HTML text, not SVG text (chart axis and value labels) or the edges of fills. In dark mode, chart labels are covered by the token choices in the spec (`ink-muted` at 5.7 to 7.8:1, `night-muted` at 7.8:1). The phase 2 walk-through and the screenshots check them by eye. The low-contrast fills the spec already accepts are checked in phase 4 step 4.
- **The inline script and `theme.ts` can drift apart.** The script in `index.html` can't import from `src/`, so the storage key and the fallback exist twice. To keep the risk low, the script stays a few lines long, and `theme.spec.ts` tests the script on its own (with the app's JavaScript blocked) as well as through the app.
- **Storage that can't be read.** Some private browsing modes throw on `localStorage`. Both the script and `theme.ts` catch that and fall back to light mode, and `theme.test.ts` covers it.
- **The mode leaking between end-to-end tests.** Playwright gives each test a fresh browser context, so `localStorage` starts empty and every test starts in light mode unless it calls `useDarkMode`. No test relies on another's mode.
- **Coverage.** The inline script isn't covered by the unit tests, but it's in `index.html`, outside the code Vitest measures. The new TypeScript files have unit tests, so frontend coverage stays above 80%.
- **Dark-only rules creeping into component CSS.** If a component needs something different in dark mode, the fix is a token, not a `[data-theme="dark"] .card { ... }` rule. `tokens.test.ts` fails on color values outside `tokens.css`. Reviewers watch for `data-theme` appearing anywhere but `tokens.css` and `theme.ts`.

## Proof

### Unit tests (Vitest)

- **`theme.test.ts`**
  - `readTheme()` returns `light` when nothing is stored, when an unknown value is stored, and when `localStorage` throws.
  - `readTheme()` returns `dark` when `dark` is stored.
  - `saveTheme()` stores the mode under `accountable-theme`, and doesn't throw when storage fails.
  - `applyTheme()` sets `data-theme` on `<html>`.
- **`ThemeSwitch.test.tsx`**
  - It renders as a switch named "Dark mode", off when the page is in light mode.
  - Clicking it, or pressing Space on it, turns it on: `aria-checked` becomes `true`, `<html>` gets `data-theme="dark"`, and `dark` is stored.
  - Clicking it again turns it back to light and stores `light`.
  - It starts on when `<html>` is already in dark mode.
- **`tokens.test.ts`:** no `.css`, `.ts` or `.tsx` file under `frontend/src`, other than `tokens.css` and test files, contains a hex color, `rgb(`, `rgba(`, or the words `white` and `black` as color values. This is the intent's "colors stay in one place".
- **`stages.test.ts`:** each stage's fill and text are the expected tokens, with Won on `ink` with `on-ink` and the open stages with `on-yellow`.
- **`Badges.test.tsx`:** the customer badge uses `ink` and `on-ink`.
- **`Sidebar` render test (in `App.test.tsx` or a new `Sidebar.test.tsx`):** the sidebar has the "Dark mode" switch.

### End-to-end tests (Playwright)

- **`theme.spec.ts`**
  - **Toggle and reload (success criterion 2):** the dashboard opens in light mode with the switch off. Turning it on gives `<html>` `data-theme="dark"` and the page a dark background. After a reload the app is still dark and the switch still on. Turning it off and reloading returns to light.
  - **The switch is on every page:** it's in the sidebar on each section, and the mode holds while moving between sections.
  - **No flash:** with `dark` stored and the app's JavaScript blocked, the page loads with `data-theme="dark"` and a dark body background. This proves the inline script works before React does.
  - **Keyboard:** Tab reaches the switch and Space toggles it.
  - **Dialogs and toasts follow the mode:** in dark mode, the deal form, the delete dialog and a toast all use the dark `panel` or `ink` colors.
- **`look.spec.ts`**
  - **Axe in both modes (success criterion 3):** the existing per-page axe contrast loop, and the forms-and-delete-dialog check, run once in light mode and once in dark mode.
  - **Screenshots (success criterion 4):** the existing screenshot test also takes the dashboard and the pipeline in dark mode. The four images are copied to `docs/changes/dark-mode/`.
- **`pipeline.spec.ts`:** the existing late-card test still finds a black card with white text in light mode. In dark mode it finds a near-white card (`rgb(244, 244, 242)`) with black text.
- **Unchanged and still passing:** every existing end-to-end test runs in light mode as before, which helps show that light mode hasn't changed.

### Checked by hand, not committed

- The phase 0 pixel comparison of every page in light mode, before and after.
- The phase 2 walk-through of every screen in dark mode, including chart labels, which axe can't check.
- The four screenshots, looked at for the low-contrast fills the spec names.

### Finished when

`npm run check` passes, and success criteria 1 to 4 in `intent.md` are each met by the tests and files above.

## What changed during the build

- **Light surfaces instead of splitting `ink`.** Phase 1 didn't sort the 46 `var(--ink)` uses into `ink` and `night`. A `light-surface` class in `tokens.css` gives an element and everything inside it the light values again. It's on the sidebar, the revenue panel, the pipeline's summary strip and the follow-ups panel, so those look the same in both modes without per-element overrides. `night`, `night-soft` and `white` are still used for the black backgrounds and their white text. `night-muted` wasn't needed: inside a light surface `grey-400` keeps its light value.
- **More tokens than listed:** `line-strong`, `grid`, `yellow-tint`, `on-night-line`, `on-night-cursor`, `shadow-hover` and `shadow-side`, for the colors that were written as rgba in components.
- **The dark values went into `tokens.css` in phase 1.** They have no effect until `<html>` carries `data-theme="dark"`, so light mode still compared as identical.
- **Tooltips** flip with the mode (`ink` with `on-ink`), as they were black in light mode. The spec said `panel`, and is corrected.
- **`Column.tsx` needed no change:** `btn-white` was already `panel`.
- **The `Sidebar` render test** is in `ThemeSwitch.test.tsx`.
- **VoiceOver** wasn't run by hand. The role, name and on/off state it reads out are covered by the unit and end-to-end tests.
- **After the review, `readTheme()` was removed.** The app never called it: only the inline script in `index.html` reads the saved mode, and the app takes the mode from the attribute that script sets. Its unit tests were removed with it. A new end-to-end test checks that an unknown stored value opens in light mode, which they used to cover. The stage and badge unit tests no longer check exact token names. The stage test now checks that every stage has a color of its own.

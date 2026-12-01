# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.
- Where black marks something in light mode (the Won stage, late cards, the "Late" and "Overdue" badges, the Delete button, toasts), it flips to near-white with black text in dark mode, so it still stands out. The sidebar and the dashboard's revenue panel stay the darkest black, set apart from a dark-grey page.
- The choice is remembered in the browser (localStorage), with no backend change, and applied before the first paint so light mode never flashes. Clearing the browser's site data resets it to light.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. The existing axe color-contrast check runs on every page in both modes, and passes.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.

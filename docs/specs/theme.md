# Spec: Light and dark mode

The colors each mode uses are under "Colors" in `design.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

11. **Dark mode flips black, not yellow.** In dark mode the page and panels turn dark, and `ink` turns near-white. Anything that's black to stand out in light mode (the Won stage, late cards, the "Late" and "Overdue" badges, the Delete button, toasts) is drawn in `ink`, so it becomes near-white with black text and still stands out. Two things don't flip: the yellows, which stay fills behind black text, and the four light surfaces (the sidebar, the dashboard's revenue panel, the pipeline's summary strip and the follow-ups panel). Inside a light surface every token keeps its light value, so the surface and everything on it (the revenue chart and figures, the follow-up badges) look the same in both modes, and the sidebar and the revenue panel stay black.
12. **Light mode by default, remembered in the browser.** The app opens in light mode until the user switches. The choice is kept in the browser's local storage, not in the database, so `npm run seed` doesn't reset it and clearing the browser's site data does. The app doesn't follow the computer's own dark mode setting.

## Behavior

- A "Dark mode" switch sits at the foot of the sidebar, so it's on every page. Turning it on switches the whole app to dark mode at once, without a reload: every section, record page, chart, side panel, dialog, menu, tooltip and toast.
- The app opens in light mode until the user turns the switch on, and then remembers the choice (decision 12). A reload, a new tab or a restart opens in the mode last chosen.
- The saved mode is applied before the page first draws, so a user in dark mode never sees a flash of light mode.
- The switch is a real switch for keyboards and screen readers: it's focusable, Space toggles it, and it announces "Dark mode, on" or "off".
- The browser's own controls follow the mode too: in dark mode the date picker, the list that opens from a drop-down, checkboxes and scrollbars are drawn dark. On the four light surfaces (decision 11) they stay light.
- Light mode looks exactly as it did before dark mode existed, apart from the switch.

## How it's built

- **Colors live only in `frontend/src/styles/tokens.css`,** as CSS variables. Light mode's values sit on `:root`, and dark mode's on `:root[data-theme="dark"]`, overriding only the tokens that change. The `light-surface` class gives an element and everything inside it the light values again, for the four light surfaces in decision 11. Components, stage colors and Recharts charts all use `var(--token)`, with no color values of their own, so they follow the mode with no code of their own.
- **The mode** is the `data-theme` attribute on `<html>`, `light` or `dark`, saved in local storage under `accountable-theme`. A small inline script in `index.html` reads it and sets the attribute before the app loads (so there's no flash), and the sidebar switch changes both. Anything other than `dark` in storage, or storage that can't be read, means light mode.

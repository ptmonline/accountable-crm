# Spec: Light and dark mode

The colors each mode uses are under "Colors" in `design.md`, and the user menu that holds the theme is in `access.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

11. **Dark mode flips black, not yellow.** In dark mode the page and panels turn dark, and `ink` turns near-white. Anything that's black to stand out in light mode (the Won stage, late cards, the "Late" and "Overdue" badges, the Delete button, toasts) is drawn in `ink`, so it becomes near-white with black text and still stands out. Two things don't flip: the yellows, which stay fills behind black text, and the four light surfaces (the sidebar, the dashboard's revenue panel, the pipeline's summary strip and the follow-ups panel). Inside a light surface every token keeps its light value, so the surface and everything on it (the revenue chart and figures, the follow-up badges) look the same in both modes, and the sidebar and the revenue panel stay black.
12. **System by default, remembered in the browser.** The theme is Light, Dark or System, and System follows the device's own light or dark setting. A browser that has never chosen starts on System. The choice is kept in the browser's local storage, not in the database or on the user's account, so it belongs to the browser: it stays when someone signs out or someone else signs in, `npm run seed` doesn't reset it, and clearing the browser's site data does.

## Behavior

- The theme is chosen in the user menu under the initials in the top bar (`access.md`), with three choices: Light, Dark and System. The current choice is checked, and picking one closes the menu.
- Choosing one switches the whole app at once, without a reload: every section, record page, chart, side panel, dialog, menu, tooltip and toast.
- On System, the app shows light or dark to match the device, and switches at once when the device's setting changes, with no reload.
- The choice is remembered (decision 12). A reload, a new tab or a restart opens with the choice last made.
- The sign-in screen follows the saved choice too.
- The saved theme is applied before the page first draws, so a user in dark mode never sees a flash of light mode.
- The three choices are a real group of radio items for keyboards and screen readers: the arrow keys move through them, Enter or Space picks one, and each announces whether it's checked, such as "System, checked".
- The browser's own controls follow the mode too: in dark mode the date picker, the list that opens from a drop-down, checkboxes and scrollbars are drawn dark. On the four light surfaces (decision 11) they stay light.

## How it's built

- **Colors live only in `frontend/src/styles/tokens.css`,** as CSS variables. Light mode's values sit on `:root`, and dark mode's on `:root[data-theme="dark"]`, overriding only the tokens that change. The `light-surface` class gives an element and everything inside it the light values again, for the four light surfaces in decision 11. Components, stage colors and Recharts charts all use `var(--token)`, with no color values of their own, so they follow the mode with no code of their own.
- **The choice** is saved in local storage under `accountable-theme`, as `light`, `dark` or `system`. Anything else in storage, nothing at all, or storage that can't be read, means System.
- **The mode on show** is the `data-theme` attribute on `<html>`, always `light` or `dark`. For System it comes from the `prefers-color-scheme` media query, and the app listens for that query to change. A small inline script in `index.html` reads the choice and sets the attribute before the app loads (so there's no flash), and the menu changes both.

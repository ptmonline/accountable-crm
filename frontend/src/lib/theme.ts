/**
 * Light or dark mode (decisions 11 and 12): kept in the browser, shown through the
 * `data-theme` attribute on <html>, which tokens.css reads.
 * The saved mode is read only by the inline script in index.html, before anything draws.
 * Here the app takes the mode from the attribute that script set.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked: the mode still changes, it just isn't remembered.
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** The mode the page is showing now. */
export function shownTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

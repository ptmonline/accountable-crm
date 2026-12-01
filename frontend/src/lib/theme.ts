/**
 * Light or dark mode (decisions 11 and 12): kept in the browser, shown through the
 * `data-theme` attribute on <html>, which tokens.css reads.
 * The inline script in index.html repeats readTheme() so the mode is set before anything draws.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** The saved mode. Anything other than "dark", or storage that can't be read, is light. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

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

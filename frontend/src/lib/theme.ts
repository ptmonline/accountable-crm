/**
 * Light, dark or System (decisions 11 and 12): the choice is kept in the browser, and
 * the mode on show is the `data-theme` attribute on <html>, which tokens.css reads.
 * The inline script in index.html applies the saved choice before anything draws;
 * `ThemeFollower` (in useTheme.ts) keeps it up to date from then on, and the user
 * menu changes it.
 */

/** The mode on show. */
export type Theme = "light" | "dark";

/** What the user picked: a mode, or System to follow the device. */
export type ThemeChoice = Theme | "system";

export const THEME_KEY = "accountable-theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The saved choice. Nothing saved, an unknown value or unreadable storage means System. */
export function savedChoice(): ThemeChoice {
  let value: string | null = null;
  try {
    value = localStorage.getItem(THEME_KEY);
  } catch {
    // Storage is blocked: fall back to System.
  }
  return value === "light" || value === "dark" ? value : "system";
}

/** Saves the choice, and says whether it could. */
export function saveChoice(choice: ThemeChoice): boolean {
  try {
    localStorage.setItem(THEME_KEY, choice);
    return true;
  } catch {
    // Storage is blocked: the mode still changes, it just isn't remembered.
    return false;
  }
}

/** The device's own setting, from `prefers-color-scheme`, or null where it can't be asked. */
export function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(DARK_QUERY)
    : null;
}

/** The mode a choice shows: System follows the device, and is light if it can't tell. */
export function modeFor(choice: ThemeChoice): Theme {
  if (choice !== "system") return choice;
  return deviceQuery()?.matches ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

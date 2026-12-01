import { useCallback, useState } from "react";
import { applyTheme, saveTheme, shownTheme, type Theme } from "./theme";

/** The mode on show, starting from what index.html applied, and a way to change it. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setShown] = useState<Theme>(shownTheme);
  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    saveTheme(next);
    setShown(next);
  }, []);
  return [theme, setTheme];
}

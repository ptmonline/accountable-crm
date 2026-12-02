import { useEffect, useSyncExternalStore } from "react";
import {
  THEME_KEY,
  applyTheme,
  deviceQuery,
  modeFor,
  saveChoice,
  savedChoice,
  type ThemeChoice,
} from "./theme";

/*
 * One source of truth for the theme choice: local storage, read through
 * `currentChoice`. Choosing a theme saves it, applies its mode and tells every
 * `useTheme` user. `ThemeFollower` makes System follow the device.
 */

/** A choice made while storage is blocked, kept for as long as the page is open. */
let unsaved: ThemeChoice | null = null;
const listeners = new Set<() => void>();

function currentChoice(): ThemeChoice {
  return unsaved ?? savedChoice();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function show() {
  applyTheme(modeFor(currentChoice()));
  listeners.forEach((listener) => listener());
}

/** Saves a choice and switches the whole app to it at once. */
export function chooseTheme(choice: ThemeChoice): void {
  unsaved = saveChoice(choice) ? null : choice;
  show();
}

/** The theme choice, kept in step everywhere it's used, and a way to change it. */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, currentChoice);
  return [choice, chooseTheme];
}

/**
 * Mounted once, above the sign-in screen and the app: applies the saved choice, and
 * while it's System, follows the device's setting as it changes. It also picks up a
 * choice made in another tab.
 */
export function ThemeFollower(): null {
  useEffect(() => {
    show();
    const query = deviceQuery();
    const follow = () => {
      if (currentChoice() === "system") show();
    };
    const otherTab = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) show();
    };
    query?.addEventListener("change", follow);
    window.addEventListener("storage", otherTab);
    return () => {
      query?.removeEventListener("change", follow);
      window.removeEventListener("storage", otherTab);
    };
  }, []);
  return null;
}

import { act, render, renderHook } from "@testing-library/react";
import {
  THEME_KEY,
  applyTheme,
  modeFor,
  saveChoice,
  savedChoice,
} from "./theme";
import { ThemeFollower, useTheme } from "./useTheme";

/** A stand-in for the device's `prefers-color-scheme: dark`, which jsdom lacks. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    listeners,
    set(next: boolean) {
      dark = next;
      listeners.forEach((fn) => fn());
    },
  };
}

const shown = () => document.documentElement.dataset.theme;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("savedChoice and saveChoice", () => {
  test("saves the choice under accountable-theme and reads it back", () => {
    // The inline script in index.html reads this exact key.
    expect(THEME_KEY).toBe("accountable-theme");
    for (const choice of ["light", "dark", "system"] as const) {
      saveChoice(choice);
      expect(localStorage.getItem("accountable-theme")).toBe(choice);
      expect(savedChoice()).toBe(choice);
    }
  });

  test("nothing saved or an unknown value means System", () => {
    expect(savedChoice()).toBe("system");
    localStorage.setItem(THEME_KEY, "purple");
    expect(savedChoice()).toBe("system");
  });

  test("storage that can't be read means System", () => {
    localStorage.setItem(THEME_KEY, "dark");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(savedChoice()).toBe("system");
  });

  test("doesn't throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveChoice("dark")).not.toThrow();
  });
});

describe("modeFor and applyTheme", () => {
  test("Light and Dark show themselves", () => {
    fakeDevice(true);
    expect(modeFor("light")).toBe("light");
    fakeDevice(false);
    expect(modeFor("dark")).toBe("dark");
  });

  test("System follows the device, and is light where it can't ask", () => {
    fakeDevice(true);
    expect(modeFor("system")).toBe("dark");
    fakeDevice(false);
    expect(modeFor("system")).toBe("light");
    vi.unstubAllGlobals();
    vi.stubGlobal("matchMedia", undefined);
    expect(modeFor("system")).toBe("light");
  });

  test("applyTheme sets data-theme on <html>", () => {
    applyTheme("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    applyTheme("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });
});

describe("useTheme and ThemeFollower", () => {
  test("useTheme starts from the saved choice", () => {
    localStorage.setItem(THEME_KEY, "dark");
    const { result } = renderHook(() => useTheme());
    expect(result.current[0]).toBe("dark");
  });

  test("choosing switches the mode, saves it, and every user sees it", () => {
    fakeDevice(true);
    const first = renderHook(() => useTheme());
    const second = renderHook(() => useTheme());
    expect(first.result.current[0]).toBe("system");
    act(() => first.result.current[1]("light"));
    expect(second.result.current[0]).toBe("light");
    expect(shown()).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  test("with storage blocked, the choice still holds while the page is open", () => {
    fakeDevice(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current[1]("dark"));
    expect(result.current[0]).toBe("dark");
    expect(shown()).toBe("dark");
    vi.restoreAllMocks();
    act(() => result.current[1]("system"));
    expect(result.current[0]).toBe("system");
    expect(shown()).toBe("light");
  });

  test("the follower applies the saved choice when it mounts", () => {
    fakeDevice(true);
    render(<ThemeFollower />);
    expect(shown()).toBe("dark");
  });

  test("on System, the follower follows the device as it changes, with no menu", () => {
    const device = fakeDevice(false);
    const { unmount } = render(<ThemeFollower />);
    expect(shown()).toBe("light");
    act(() => device.set(true));
    expect(shown()).toBe("dark");
    act(() => device.set(false));
    expect(shown()).toBe("light");
    unmount();
    expect(device.listeners.size).toBe(0);
  });

  test("on Light or Dark, the device's changes are ignored", () => {
    const device = fakeDevice(false);
    render(<ThemeFollower />);
    const { result } = renderHook(() => useTheme());
    act(() => result.current[1]("light"));
    act(() => device.set(true));
    expect(shown()).toBe("light");
    act(() => result.current[1]("system"));
    expect(shown()).toBe("dark");
  });

  test("a choice made in another tab is picked up", () => {
    fakeDevice(false);
    render(<ThemeFollower />);
    const { result } = renderHook(() => useTheme());
    localStorage.setItem(THEME_KEY, "dark");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY }));
    });
    expect(result.current[0]).toBe("dark");
    expect(shown()).toBe("dark");
  });
});

import { THEME_KEY, applyTheme, saveTheme, shownTheme } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("saveTheme", () => {
  test("saves the mode under accountable-theme", () => {
    saveTheme("dark");
    // The inline script in index.html reads this exact key.
    expect(THEME_KEY).toBe("accountable-theme");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
    saveTheme("light");
    expect(localStorage.getItem("accountable-theme")).toBe("light");
  });

  test("doesn't throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveTheme("dark")).not.toThrow();
  });
});

describe("applyTheme and shownTheme", () => {
  test("applyTheme sets data-theme on <html>", () => {
    applyTheme("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    applyTheme("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  test("shownTheme reads the mode back, and is light when none is set", () => {
    expect(shownTheme()).toBe("light");
    applyTheme("dark");
    expect(shownTheme()).toBe("dark");
  });
});

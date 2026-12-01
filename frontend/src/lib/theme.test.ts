import {
  THEME_KEY,
  applyTheme,
  readTheme,
  saveTheme,
  shownTheme,
} from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("readTheme", () => {
  test("is light when nothing is saved", () => {
    expect(readTheme()).toBe("light");
  });

  test("is dark when dark is saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readTheme()).toBe("dark");
  });

  test("is light when something unknown is saved", () => {
    localStorage.setItem(THEME_KEY, "purple");
    expect(readTheme()).toBe("light");
  });

  test("is light when storage can't be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readTheme()).toBe("light");
  });
});

describe("saveTheme", () => {
  test("saves the mode under accountable-theme", () => {
    saveTheme("dark");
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

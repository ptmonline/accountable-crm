import { useTheme } from "../lib/useTheme";
import { Icon } from "./Icon";
import styles from "./ThemeSwitch.module.css";

/** The "Dark mode" switch at the foot of the sidebar. */
export function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={styles.switch}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Icon name="moon" />
      <span className={styles.label}>Dark mode</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </button>
  );
}

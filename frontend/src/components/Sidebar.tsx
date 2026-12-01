import { NavLink, Link } from "react-router";
import { Icon, type IconName } from "./Icon";
import { ThemeSwitch } from "./ThemeSwitch";
import styles from "./Sidebar.module.css";

const SECTIONS: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  { to: "/organizations", label: "Organizations", icon: "building" },
  { to: "/contacts", label: "Contacts", icon: "user" },
  { to: "/deals", label: "Deals", icon: "tag" },
  { to: "/pipeline", label: "Pipeline", icon: "board" },
];

export function Sidebar() {
  return (
    <aside className={`light-surface ${styles.sidebar}`}>
      <Link
        to="/"
        className={styles.brand}
        aria-label="Accountable, go to the dashboard"
      >
        <span className={styles.mark} aria-hidden="true">
          A
        </span>
        <span className={styles.word}>Accountable</span>
      </Link>
      <p className={styles.tagline}>Every deal, accounted for.</p>
      <nav className={styles.nav} aria-label="Sections">
        {SECTIONS.map((s) => (
          <NavLink
            key={s.to}
            to={s.to}
            end={s.to === "/"}
            className={({ isActive }) =>
              `${styles.link} ${isActive ? styles.active : ""}`
            }
          >
            <Icon name={s.icon} />
            {s.label}
          </NavLink>
        ))}
      </nav>
      <div className={styles.foot}>
        <ThemeSwitch />
      </div>
    </aside>
  );
}

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useId } from "react";
import { useSession } from "../auth/session";
import { initials } from "../lib/initials";
import type { ThemeChoice } from "../lib/theme";
import { useTheme } from "../lib/useTheme";
import { Icon, type IconName } from "./Icon";
import styles from "./UserMenu.module.css";

const THEMES: { value: ThemeChoice; label: string; icon: IconName }[] = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "System", icon: "monitor" },
];

const isChoice = (value: string): value is ThemeChoice =>
  THEMES.some((t) => t.value === value);

/** The initials on the right of the top bar, and the menu under them. */
export function UserMenu() {
  const { user, signOut } = useSession();
  const [theme, setTheme] = useTheme();
  const themeLabel = useId();

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        className={styles.trigger}
        aria-label={`Account menu for ${user.name ?? user.email}`}
      >
        {initials(user.name, user.email)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} align="end" sideOffset={8}>
          <div className={styles.who}>
            {user.name && <p className={styles.name}>{user.name}</p>}
            <p className={styles.email}>{user.email}</p>
          </div>
          <Menu.Separator className={styles.divider} />
          <Menu.Label id={themeLabel} className={styles.label}>
            Theme
          </Menu.Label>
          <Menu.RadioGroup
            aria-labelledby={themeLabel}
            value={theme}
            onValueChange={(value) => isChoice(value) && setTheme(value)}
          >
            {THEMES.map((t) => (
              <Menu.RadioItem
                key={t.value}
                value={t.value}
                className={styles.item}
              >
                <Icon name={t.icon} />
                {t.label}
                <Menu.ItemIndicator className={styles.check}>
                  <Icon name="check" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className={styles.divider} />
          <Menu.Item className={styles.item} onSelect={() => void signOut()}>
            <Icon name="sign-out" />
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

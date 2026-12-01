import * as Menu from "@radix-ui/react-dropdown-menu";
import { Icon, type IconName } from "./Icon";
import styles from "./DataTable.module.css";

export interface RowAction {
  label: string;
  icon: IconName;
  onSelect: () => void;
}

/** The "…" menu at a row's end, with Edit and Delete. */
export function RowActions({
  label,
  actions,
}: {
  label: string;
  actions: RowAction[];
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        className="icon-btn"
        aria-label={`Actions for ${label}`}
        onClick={(e) => e.stopPropagation()}
      >
        <Icon name="more" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className={styles.menu}
          align="end"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
        >
          {actions.map((a) => (
            <Menu.Item
              key={a.label}
              className={styles.menuItem}
              onSelect={a.onSelect}
            >
              <Icon name={a.icon} />
              {a.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

import { Link } from "react-router";
import type { TimelineItem } from "../api/types";
import { Icon, type IconName } from "../components/Icon";
import { format, subDays } from "date-fns";
import { formatDateTime, parseLocal } from "../lib/format";
import styles from "./Dashboard.module.css";

const ICONS: Record<string, IconName> = {
  call: "phone",
  email: "mail",
  note: "note",
};

/** When, in short: "Today, 10:15", "Yesterday, 16:40" or "26 Nov 2026, 09:05". */
export function shortWhen(at: string, today: string): string {
  const day = at.slice(0, 10);
  const time = at.slice(11, 16);
  if (day === today) return `Today, ${time}`;
  if (day === format(subDays(parseLocal(today), 1), "yyyy-MM-dd"))
    return `Yesterday, ${time}`;
  return formatDateTime(at);
}

export function RecentActivity({
  data,
  today,
}: {
  data: TimelineItem[];
  today: string;
}) {
  return (
    <section className="panel" aria-labelledby="recent-heading">
      <h2 className="panel-title" id="recent-heading">
        Recent activity
      </h2>
      <p className="panel-subtitle">The latest across every contact and deal</p>
      {data.length === 0 ? (
        <p className="empty">
          No activity yet. Log a call, email or note from a contact or a deal.
        </p>
      ) : (
        <ul className={styles.list} style={{ marginTop: 8 }}>
          {data.map((item) =>
            item.kind === "stage_change" ? (
              <li key={`s${item.id}`}>
                <span className={`${styles.activityIcon} ${styles.stageIcon}`}>
                  <Icon name="arrow" />
                </span>
                <div className={styles.itemBody}>
                  <p className={styles.itemWhat}>
                    Moved from {item.from_stage} to {item.to_stage}
                  </p>
                  <p className={styles.itemRecord}>
                    <Link className="link" to={`/deals/${item.deal_id}`}>
                      {item.deal_name}
                    </Link>
                  </p>
                </div>
                <span className={styles.at}>{shortWhen(item.at, today)}</span>
              </li>
            ) : (
              <li key={`a${item.id}`}>
                <span className={styles.activityIcon}>
                  <Icon name={ICONS[item.type]} />
                </span>
                <div className={styles.itemBody}>
                  <p className={styles.itemWhat}>{item.description}</p>
                  <p className={styles.itemRecord}>
                    {item.deal_id ? (
                      <Link className="link" to={`/deals/${item.deal_id}`}>
                        {item.deal_name}
                      </Link>
                    ) : (
                      <Link
                        className="link"
                        to={`/contacts/${item.contact_id}`}
                      >
                        {item.contact_name}
                      </Link>
                    )}
                  </p>
                </div>
                <span className={styles.at}>{shortWhen(item.at, today)}</span>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

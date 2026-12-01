import { useState } from "react";
import { Link } from "react-router";
import { useUpdateActivity } from "../api/hooks";
import type { Activity, Dashboard } from "../api/types";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { formatDayMonth } from "../lib/format";
import styles from "./Dashboard.module.css";

function Row({
  item,
  today,
  onDone,
}: {
  item: Activity;
  today: string;
  onDone: (item: Activity) => void;
}) {
  const overdue = item.follow_up_date! < today;
  const isToday = item.follow_up_date === today;
  return (
    <li>
      <input
        type="checkbox"
        className={styles.checkbox}
        aria-label={`Mark done: ${item.description}`}
        onChange={() => onDone(item)}
      />
      <div className={styles.itemBody}>
        <p className={styles.itemWhat}>{item.description}</p>
        <p className={styles.itemRecord}>
          {item.contact_id && (
            <Link className="link" to={`/contacts/${item.contact_id}`}>
              {item.contact_name}
            </Link>
          )}
          {item.contact_id && item.deal_id && " · "}
          {item.deal_id && (
            <Link className="link" to={`/deals/${item.deal_id}`}>
              {item.deal_name}
            </Link>
          )}
        </p>
      </div>
      {overdue ? (
        <span className={`${styles.due} ${styles.dueOverdue}`}>
          <Icon name="clock" size={12} />
          {formatDayMonth(item.follow_up_date!)} · Overdue
        </span>
      ) : (
        <span className={`${styles.due} ${isToday ? styles.dueToday : ""}`}>
          {isToday ? "Today" : formatDayMonth(item.follow_up_date!)}
        </span>
      )}
    </li>
  );
}

/** Open follow-ups in the yellow panel: Overdue, then Coming up. Ticking one marks it done. */
export function FollowUps({
  data,
  today,
}: {
  data: Dashboard["follow_ups"];
  today: string;
}) {
  const update = useUpdateActivity();
  const toast = useToast();
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set());

  const markDone = (item: Activity) => {
    setDoneIds((ids) => new Set(ids).add(item.id));
    update.mutate(
      { id: item.id, done: true },
      {
        onError: () => {
          setDoneIds((ids) => {
            const next = new Set(ids);
            next.delete(item.id);
            return next;
          });
          toast("Couldn't mark the follow-up done. Try again.");
        },
      },
    );
  };

  const overdue = data.overdue.filter((i) => !doneIds.has(i.id));
  const comingUp = data.coming_up.filter((i) => !doneIds.has(i.id));

  return (
    <section
      className={`panel light-surface ${styles.followUps}`}
      aria-labelledby="follow-ups-heading"
    >
      <h2 className="panel-title" id="follow-ups-heading">
        Follow-ups
      </h2>
      <p className={`panel-subtitle ${styles.followUpsSubtitle}`}>
        Tick one to mark it done
      </p>

      <h3 className={styles.group} id="overdue-heading">
        Overdue <span className={styles.groupCount}>{overdue.length}</span>
      </h3>
      {overdue.length === 0 ? (
        <p className={styles.emptyLine}>Nothing overdue.</p>
      ) : (
        <ul className={styles.list} aria-labelledby="overdue-heading">
          {overdue.map((item) => (
            <Row key={item.id} item={item} today={today} onDone={markDone} />
          ))}
        </ul>
      )}

      <h3 className={styles.group} id="coming-up-heading">
        Coming up <span className={styles.groupCount}>{comingUp.length}</span>
      </h3>
      {comingUp.length === 0 ? (
        <p className={styles.emptyLine}>Nothing in the next 14 days.</p>
      ) : (
        <ul className={styles.list} aria-labelledby="coming-up-heading">
          {comingUp.map((item) => (
            <Row key={item.id} item={item} today={today} onDone={markDone} />
          ))}
        </ul>
      )}
    </section>
  );
}

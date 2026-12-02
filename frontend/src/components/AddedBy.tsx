import type { AddedBy as Who, UserRef } from "../api/types";
import { formatDate } from "../lib/format";
import styles from "./AddedBy.module.css";

/** A user's name, or "Sample data" for records no user added. */
export function userName(user: UserRef | null): string {
  return user?.name ?? "Sample data";
}

/** Shown once someone else changed the record, or it changed after it was added. */
function wasChanged(record: Who & { created_at: string; updated_at: string }) {
  return (
    record.updated_by?.id !== record.created_by?.id ||
    record.updated_at !== record.created_at
  );
}

/** The "Added by …" and "Last changed by …" lines at the foot of a details panel. */
export function AddedBy({
  record,
}: {
  record: Who & { created_at: string; updated_at: string };
}) {
  return (
    <div className={styles.addedBy}>
      <p>
        Added by {userName(record.created_by)},{" "}
        <span className={styles.date}>{formatDate(record.created_at)}</span>
      </p>
      {wasChanged(record) && (
        <p>
          Last changed by {userName(record.updated_by)},{" "}
          <span className={styles.date}>{formatDate(record.updated_at)}</span>
        </p>
      )}
    </div>
  );
}

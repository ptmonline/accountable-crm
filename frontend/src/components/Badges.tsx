import type { ContactStatus, FollowUpState } from "../api/types";
import { formatDate } from "../lib/format";
import { STAGE_COLORS, type Stage } from "../lib/stages";
import { Icon } from "./Icon";
import styles from "./Badges.module.css";

export function StageBadge({ stage }: { stage: Stage }) {
  const colors = STAGE_COLORS[stage];
  return (
    <span
      className="badge"
      style={{ background: colors.fill, color: colors.text }}
    >
      {stage}
    </span>
  );
}

const STATUS_LABEL: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};
const STATUS_COLORS: Record<
  ContactStatus,
  { background: string; color: string }
> = {
  lead: { background: "var(--yellow-100)", color: "var(--on-yellow)" },
  qualified: { background: "var(--yellow-300)", color: "var(--on-yellow)" },
  customer: { background: "var(--ink)", color: "var(--on-ink)" },
};

export function statusLabel(status: ContactStatus): string {
  return STATUS_LABEL[status];
}

export function StatusBadge({ status }: { status: ContactStatus }) {
  return (
    <span className="badge" style={STATUS_COLORS[status]}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** "Late" with a clock icon: in ink, or black on yellow on a late card, which is already in ink. */
export function LateBadge({ onLateCard = false }: { onLateCard?: boolean }) {
  return (
    <span className={`badge ${onLateCard ? styles.lateOnCard : styles.late}`}>
      <Icon name="clock" size={12} />
      Late
    </span>
  );
}

/** A follow-up date: black "Overdue", yellow coming up, grey and struck through when done. */
export function FollowUpBadge({
  date,
  state,
}: {
  date: string;
  state: FollowUpState;
}) {
  const label = formatDate(date);
  if (state === "overdue") {
    return (
      <span className={`badge ${styles.overdue}`}>
        <Icon name="clock" size={12} />
        {label} · Overdue
      </span>
    );
  }
  if (state === "done") {
    return (
      <span className={`badge ${styles.done}`}>
        <span className="visually-hidden">Done: </span>
        {label}
      </span>
    );
  }
  return (
    <span
      className={`badge ${state === "coming_up" ? styles.comingUp : styles.later}`}
    >
      <Icon name="clock" size={12} />
      Follow up {label}
    </span>
  );
}

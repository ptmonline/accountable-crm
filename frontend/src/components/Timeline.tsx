import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { Link } from "react-router";
import {
  useDeleteActivity,
  useTimeline,
  useUpdateActivity,
} from "../api/hooks";
import type { Activity, TimelineItem } from "../api/types";
import { formatDateTime } from "../lib/format";
import { ActivityForm } from "./ActivityForm";
import { userName } from "./AddedBy";
import { FollowUpBadge } from "./Badges";
import { Icon, type IconName } from "./Icon";
import { SidePanel } from "./SidePanel";
import { useToast } from "./Toast";
import styles from "./Timeline.module.css";

const TYPE_ICON: Record<Activity["type"], IconName> = {
  call: "phone",
  email: "mail",
  note: "note",
};
const TYPE_LABEL: Record<Activity["type"], string> = {
  call: "Call",
  email: "Email",
  note: "Note",
};

/** Newest first, by when it happened; ties by the newest id. The backend sends this order too. */
export function sortNewestFirst(items: TimelineItem[]): TimelineItem[] {
  return [...items].sort((a, b) =>
    a.at === b.at ? b.id - a.id : a.at < b.at ? 1 : -1,
  );
}

export function Timeline({
  items,
  viewpoint,
  onEdit,
  onDelete,
  onToggleDone,
}: {
  items: TimelineItem[];
  /** The record whose page this is: the link shown is to the other record. */
  viewpoint: "contact" | "deal";
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity, done: boolean) => void;
}) {
  if (items.length === 0) {
    return (
      <p className={styles.empty}>
        No activities yet. Log a call, email or note to start the timeline.
      </p>
    );
  }
  return (
    <ol className={styles.list} aria-label="Timeline">
      {sortNewestFirst(items).map((item) =>
        item.kind === "stage_change" ? (
          <li key={`s${item.id}`} className={styles.item}>
            <span className={`${styles.icon} ${styles.stageIcon}`}>
              <Icon name="arrow" />
            </span>
            <div className={styles.body}>
              <p className={styles.description}>
                Moved from {item.from_stage} to {item.to_stage}
              </p>
              <p className={styles.meta}>
                <span>Stage change</span>
                <span className={styles.when}>{formatDateTime(item.at)}</span>
              </p>
            </div>
          </li>
        ) : (
          <li key={`a${item.id}`} className={styles.item}>
            <span
              className={styles.icon}
              aria-label={TYPE_LABEL[item.type]}
              role="img"
            >
              <Icon name={TYPE_ICON[item.type]} />
            </span>
            <div className={styles.body}>
              <p className={styles.description}>{item.description}</p>
              <p className={styles.meta}>
                <span>{TYPE_LABEL[item.type]}</span>
                <span className={styles.when}>
                  {formatDateTime(item.occurred_at)}
                </span>
                <span>Added by {userName(item.created_by)}</span>
                {viewpoint === "deal" && item.contact_id && (
                  <span>
                    with{" "}
                    <Link className="link" to={`/contacts/${item.contact_id}`}>
                      {item.contact_name}
                    </Link>
                  </span>
                )}
                {viewpoint === "contact" && item.deal_id && (
                  <span>
                    on{" "}
                    <Link className="link" to={`/deals/${item.deal_id}`}>
                      {item.deal_name}
                    </Link>
                  </span>
                )}
              </p>
              {item.follow_up_date && (
                <div className={styles.followUp}>
                  <FollowUpBadge
                    date={item.follow_up_date}
                    state={item.follow_up_state}
                  />
                  <label className={styles.done}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={(e) => onToggleDone(item, e.target.checked)}
                    />
                    Done
                  </label>
                </div>
              )}
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Edit activity: ${item.description}`}
                onClick={() => onEdit(item)}
              >
                <Icon name="edit" />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Delete activity: ${item.description}`}
                onClick={() => onDelete(item)}
              >
                <Icon name="trash" />
              </button>
            </div>
          </li>
        ),
      )}
    </ol>
  );
}

/** A record's timeline with "Log activity", editing, deleting and marking follow-ups done. */
export function TimelineSection({
  kind,
  id,
  organizationId,
}: {
  kind: "contacts" | "deals";
  id: number;
  organizationId?: number | null;
}) {
  const timeline = useTimeline(kind, id);
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const toast = useToast();
  const [form, setForm] = useState<{ activity?: Activity } | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  const toggleDone = (activity: Activity, done: boolean) =>
    update.mutate(
      { id: activity.id, done },
      { onError: () => toast("Couldn't update the follow-up. Try again.") },
    );

  const confirmDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        toast("Deleted the activity.");
      },
      onError: () => toast("Couldn't delete the activity. Try again."),
    });
  };

  return (
    <section className="panel" aria-labelledby={`timeline-${kind}-${id}`}>
      <div className={styles.head}>
        <h2 className="panel-title" id={`timeline-${kind}-${id}`}>
          Timeline
        </h2>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setForm({})}
        >
          <Icon name="plus" />
          Log activity
        </button>
      </div>
      {timeline.isPending && <div className="skeleton" />}
      {timeline.isError && (
        <p className={styles.empty}>Couldn't load the timeline.</p>
      )}
      {timeline.data && (
        <Timeline
          items={timeline.data}
          viewpoint={kind === "contacts" ? "contact" : "deal"}
          onEdit={(activity) => setForm({ activity })}
          onDelete={setDeleting}
          onToggleDone={toggleDone}
        />
      )}

      <SidePanel
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        title={form?.activity ? "Edit activity" : "Log activity"}
      >
        {form && (
          <ActivityForm
            activity={form.activity}
            contactId={kind === "contacts" ? id : undefined}
            dealId={kind === "deals" ? id : undefined}
            organizationId={organizationId}
            onDone={() => {
              setForm(null);
              toast(
                form.activity ? "Saved the activity." : "Logged the activity.",
              );
            }}
            onCancel={() => setForm(null)}
          />
        )}
      </SidePanel>

      <Dialog.Root
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.confirm} role="alertdialog">
            <Dialog.Title className="panel-title">
              Delete this activity?
            </Dialog.Title>
            <Dialog.Description className="muted" style={{ marginTop: 8 }}>
              “{deleting?.description}” will be removed from every timeline it's
              on. This can't be undone.
            </Dialog.Description>
            <div className={styles.confirmButtons}>
              <Dialog.Close className="btn">Cancel</Dialog.Close>
              <button
                type="button"
                className="btn btn-dark"
                onClick={confirmDelete}
                disabled={remove.isPending}
              >
                <Icon name="warning" />
                Delete activity
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}

import * as Dialog from "@radix-ui/react-dialog";
import {
  useDeleteImpact,
  useDeleteRecord,
  type RecordKind,
} from "../api/hooks";
import type { DeleteImpact } from "../api/types";
import { plural } from "../lib/format";
import { Icon } from "./Icon";
import { useToast } from "./Toast";
import styles from "./ConfirmDelete.module.css";

const NOUN: Record<RecordKind, string> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
};

const activities = (n: number) => plural(n, "activity", "activities");

/** The consequences of a delete in plain words, leaving out anything with a count of zero. */
export function describeImpact(
  kind: RecordKind,
  impact: DeleteImpact,
): string[] {
  const n = (key: string) => impact[key] ?? 0;
  const lines: string[] = [];
  if (kind === "organizations") {
    if (n("contacts_kept"))
      lines.push(
        `Its ${plural(n("contacts_kept"), "contact")} will be kept with no organization.`,
      );
    if (n("deals_deleted") && n("activities_deleted")) {
      lines.push(
        `Its ${plural(n("deals_deleted"), "deal")} and ${activities(n("activities_deleted"))} linked only to them will be deleted.`,
      );
    } else if (n("deals_deleted")) {
      lines.push(`Its ${plural(n("deals_deleted"), "deal")} will be deleted.`);
    }
    if (n("activities_kept")) {
      lines.push(
        `${activities(n("activities_kept"))} also linked to a contact will stay with the contact.`,
      );
    }
  } else if (kind === "contacts") {
    if (n("deals_kept"))
      lines.push(
        `Their ${plural(n("deals_kept"), "deal")} will be kept with no main contact.`,
      );
    if (n("activities_deleted"))
      lines.push(
        `${activities(n("activities_deleted"))} linked only to them will be deleted.`,
      );
    if (n("activities_kept"))
      lines.push(
        `${activities(n("activities_kept"))} also linked to a deal will stay on the deal.`,
      );
  } else {
    if (n("activities_deleted"))
      lines.push(
        `${activities(n("activities_deleted"))} linked only to it will be deleted.`,
      );
    if (n("activities_kept"))
      lines.push(
        `${activities(n("activities_kept"))} also linked to a contact will stay on the contact.`,
      );
    if (n("stage_changes_deleted")) {
      lines.push(
        `Its ${plural(n("stage_changes_deleted"), "stage change")} will be deleted from the history.`,
      );
    }
  }
  if (lines.length === 0) lines.push("Nothing else is linked to it.");
  return lines.map((line) => line.charAt(0).toUpperCase() + line.slice(1));
}

/** Asks before deleting, and says what happens to the linked records. */
export function ConfirmDelete({
  kind,
  id,
  name,
  open,
  onOpenChange,
  onDeleted,
}: {
  kind: RecordKind;
  id: number;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const impact = useDeleteImpact(kind, id, open);
  const remove = useDeleteRecord(kind);
  const toast = useToast();
  const noun = NOUN[kind];

  const confirm = () =>
    remove
      .mutateAsync(id)
      .then(() => {
        onDeleted?.();
        onOpenChange(false);
        toast(`Deleted ${name}.`);
        // Let the record's page close before its queries are dropped and the rest refreshed.
        window.setTimeout(() => void remove.forget(id), 0);
      })
      .catch(() => toast(`Couldn't delete the ${noun}. Try again.`));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} role="alertdialog">
          <Dialog.Title className={styles.title}>Delete {name}?</Dialog.Title>
          <Dialog.Description asChild>
            <div className={styles.consequences}>
              {impact.isPending && (
                <p className="muted">Checking linked records…</p>
              )}
              {impact.isError && <p>Couldn't check the linked records.</p>}
              {impact.data &&
                describeImpact(kind, impact.data).map((line) => (
                  <p key={line}>{line}</p>
                ))}
              <p className="muted">This can't be undone.</p>
            </div>
          </Dialog.Description>
          <div className={styles.buttons}>
            <Dialog.Close className="btn">Cancel</Dialog.Close>
            <button
              type="button"
              className="btn btn-dark"
              onClick={confirm}
              disabled={remove.isPending || !impact.data}
            >
              <Icon name="warning" />
              Delete {noun}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

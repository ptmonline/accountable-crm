import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useDeal, useUpdateDeal } from "../api/hooks";
import { LateBadge, StageBadge } from "../components/Badges";
import { AddedBy } from "../components/AddedBy";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealForm } from "../components/DealForm";
import { SidePanel } from "../components/SidePanel";
import { TimelineSection } from "../components/Timeline";
import { useToast } from "../components/Toast";
import { formatDate, money } from "../lib/format";
import { STAGES, type Stage } from "../lib/stages";
import { NotFoundPage } from "./NotFoundPage";
import { RecordHeader } from "./RecordHeader";
import styles from "./Pages.module.css";

export function DealPage() {
  const id = Number(useParams().id);
  const query = useDeal(id);
  const changeStage = useUpdateDeal(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.error instanceof ApiError && query.error.status === 404)
    return <NotFoundPage what="deal" />;
  if (query.isError) return <p className="empty">Couldn't load this deal.</p>;
  if (!query.data) return <div className="skeleton" />;
  const deal = query.data;

  const onStage = (stage: Stage) =>
    changeStage.mutate(
      { stage },
      {
        onSuccess: (saved) => toast(`Moved ${saved.name} to ${saved.stage}.`),
        onError: () => toast("Couldn't change the stage. Try again."),
      },
    );

  return (
    <>
      <RecordHeader
        back={{ to: "/deals", label: "Deals" }}
        title={deal.name}
        badge={<StageBadge stage={deal.stage} />}
        subtitle={deal.organization_name}
        noun="deal"
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      />
      <div className={styles.recordGrid}>
        <section className="panel" aria-labelledby="details-heading">
          <h2 className="panel-title" id="details-heading">
            Details
          </h2>
          <dl className={styles.details}>
            <div>
              <dt>
                <label htmlFor="stage-picker">Stage</label>
              </dt>
              <dd>
                <select
                  id="stage-picker"
                  className={`input ${styles.stagePicker}`}
                  value={deal.stage}
                  disabled={changeStage.isPending}
                  onChange={(e) => onStage(e.target.value as Stage)}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div>
              <dt>Organization</dt>
              <dd>
                <Link
                  className="link"
                  to={`/organizations/${deal.organization_id}`}
                >
                  {deal.organization_name}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Main contact</dt>
              <dd>
                {deal.main_contact_id ? (
                  <Link
                    className="link"
                    to={`/contacts/${deal.main_contact_id}`}
                  >
                    {deal.main_contact_name}
                  </Link>
                ) : (
                  <span className="muted">No main contact</span>
                )}
              </dd>
            </div>
            <div className={styles.figures}>
              <div>
                <dt>Value</dt>
                <dd className={styles.figure}>{money(deal.value)}</dd>
              </div>
              <div>
                <dt>Probability</dt>
                <dd className={styles.figure}>{deal.probability}%</dd>
              </div>
            </div>
            <div>
              <dt>Expected revenue</dt>
              <dd className={styles.figure}>{money(deal.expected_revenue)}</dd>
            </div>
            <div>
              <dt>
                {deal.stage === "Won" || deal.stage === "Lost"
                  ? "Close date"
                  : "Expected close date"}
              </dt>
              <dd className={`mono ${deal.is_late ? styles.lateDate : ""}`}>
                {deal.close_date ? (
                  formatDate(deal.close_date)
                ) : (
                  <span className="muted">Not set</span>
                )}
                {deal.is_late && <LateBadge />}
              </dd>
            </div>
          </dl>
          <AddedBy record={deal} />
        </section>
        <div className={styles.stack}>
          <TimelineSection
            kind="deals"
            id={deal.id}
            organizationId={deal.organization_id}
          />
        </div>
      </div>

      <SidePanel
        open={editing}
        onOpenChange={setEditing}
        title={`Edit ${deal.name}`}
      >
        {editing && (
          <DealForm
            deal={deal}
            onDone={(s) => {
              setEditing(false);
              toast(`Saved ${s.name}.`);
            }}
            onCancel={() => setEditing(false)}
          />
        )}
      </SidePanel>
      <ConfirmDelete
        kind="deals"
        id={deal.id}
        name={deal.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/deals")}
      />
    </>
  );
}

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useContact } from "../api/hooks";
import { LateBadge, StageBadge, StatusBadge } from "../components/Badges";
import { AddedBy } from "../components/AddedBy";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactForm } from "../components/ContactForm";
import { SidePanel } from "../components/SidePanel";
import { TimelineSection } from "../components/Timeline";
import { useToast } from "../components/Toast";
import { formatDate, money, plural } from "../lib/format";
import { NotFoundPage } from "./NotFoundPage";
import { RecordHeader } from "./RecordHeader";
import styles from "./Pages.module.css";

export function ContactPage() {
  const id = Number(useParams().id);
  const query = useContact(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.error instanceof ApiError && query.error.status === 404)
    return <NotFoundPage what="contact" />;
  if (query.isError)
    return <p className="empty">Couldn't load this contact.</p>;
  if (!query.data) return <div className="skeleton" />;
  const contact = query.data;

  return (
    <>
      <RecordHeader
        back={{ to: "/contacts", label: "Contacts" }}
        title={contact.name}
        badge={<StatusBadge status={contact.status} />}
        subtitle={
          [contact.job_title, contact.organization_name]
            .filter(Boolean)
            .join(" at ") || undefined
        }
        noun="contact"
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
              <dt>Organization</dt>
              <dd>
                {contact.organization_id ? (
                  <Link
                    className="link"
                    to={`/organizations/${contact.organization_id}`}
                  >
                    {contact.organization_name}
                  </Link>
                ) : (
                  <span className="muted">No organization</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Job title</dt>
              <dd>
                {contact.job_title ?? <span className="muted">Not set</span>}
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                {contact.email ? (
                  <a className="link" href={`mailto:${contact.email}`}>
                    {contact.email}
                  </a>
                ) : (
                  <span className="muted">Not set</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd className="mono">
                {contact.phone ?? <span className="muted">Not set</span>}
              </dd>
            </div>
          </dl>
          <AddedBy record={contact} />
        </section>

        <div className={styles.stack}>
          <section className="panel" aria-labelledby="deals-heading">
            <h2 className="panel-title" id="deals-heading">
              Deals
            </h2>
            <p className="panel-subtitle">
              {plural(contact.deals.length, "deal")} as main contact
            </p>
            {contact.deals.length === 0 ? (
              <p className="empty">
                {contact.name} isn't the main contact on any deal.
              </p>
            ) : (
              <ul
                className={styles.linked}
                aria-label="Deals"
                style={{ marginTop: 8 }}
              >
                {contact.deals.map((d) => (
                  <li key={d.id}>
                    <Link to={`/deals/${d.id}`} className={styles.linkedRow}>
                      <span>
                        <span className={styles.linkedName}>{d.name}</span>{" "}
                        <StageBadge stage={d.stage} />
                      </span>
                      <span className="mono">{money(d.value)}</span>
                      <span
                        className={`mono ${d.is_late ? styles.lateDate : styles.linkedSub}`}
                      >
                        {d.is_late && <LateBadge />}
                        {d.close_date
                          ? formatDate(d.close_date)
                          : "No close date"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <TimelineSection kind="contacts" id={contact.id} />
        </div>
      </div>

      <SidePanel
        open={editing}
        onOpenChange={setEditing}
        title={`Edit ${contact.name}`}
      >
        {editing && (
          <ContactForm
            contact={contact}
            onDone={(s) => {
              setEditing(false);
              toast(`Saved ${s.name}.`);
            }}
            onCancel={() => setEditing(false)}
          />
        )}
      </SidePanel>
      <ConfirmDelete
        kind="contacts"
        id={contact.id}
        name={contact.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/contacts")}
      />
    </>
  );
}

import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useContacts } from "../api/hooks";
import type { Contact, ContactStatus } from "../api/types";
import { StatusBadge, statusLabel } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactForm } from "../components/ContactForm";
import { DataTable, type Column } from "../components/DataTable";
import { PageHeader } from "../components/PageHeader";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { number } from "../lib/format";
import styles from "./Pages.module.css";

const FILTERS: { value: ContactStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

export function ContactsPage() {
  const contacts = useContacts();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = (FILTERS.find((f) => f.value === params.get("status"))
    ?.value ?? "all") as ContactStatus | "all";
  const [form, setForm] = useState<{ contact?: Contact } | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const all = useMemo(() => contacts.data ?? [], [contacts.data]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {
      all: all.length,
      lead: 0,
      qualified: 0,
      customer: 0,
    };
    for (const contact of all) c[contact.status] += 1;
    return c;
  }, [all]);
  const rows = useMemo(
    () => (status === "all" ? all : all.filter((c) => c.status === status)),
    [all, status],
  );

  const columns = useMemo<Column<Contact>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (c) => c.name,
        cell: (c) => (
          <Link
            to={`/contacts/${c.id}`}
            className={styles.nameCell}
            onClick={(e) => e.stopPropagation()}
          >
            {c.name}
          </Link>
        ),
      },
      { id: "job", header: "Job title", value: (c) => c.job_title },
      {
        id: "organization",
        header: "Organization",
        value: (c) => c.organization_name,
      },
      {
        id: "status",
        header: "Status",
        value: (c) => ["lead", "qualified", "customer"].indexOf(c.status),
        searchText: (c) => statusLabel(c.status),
        cell: (c) => <StatusBadge status={c.status} />,
        numeric: false,
      },
      { id: "email", header: "Email", value: (c) => c.email },
      { id: "phone", header: "Phone", value: (c) => c.phone, mono: true },
    ],
    [],
  );

  const chips = (
    <div className={styles.chips} role="group" aria-label="Filter by status">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          className={`${styles.chip} ${status === f.value ? styles.chipOn : ""}`}
          aria-pressed={status === f.value}
          onClick={() =>
            setParams(f.value === "all" ? {} : { status: f.value }, {
              replace: true,
            })
          }
        >
          {f.label}
          <span className={styles.chipCount}>{number(counts[f.value])}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="Leads, qualified contacts and customers"
      />
      {contacts.isPending && <div className="skeleton" />}
      {contacts.isError && (
        <p className="empty">
          Couldn't load the contacts. Is the server running?
        </p>
      )}
      {contacts.data && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(c) => c.id}
          getRowLabel={(c) => c.name}
          noun={["contact", "contacts"]}
          toolbar={chips}
          onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          addLabel="Add contact"
          onAdd={() => setForm({})}
          emptyText={
            status === "all"
              ? "No contacts yet. Add a lead or a customer to get started."
              : `No contacts with the ${statusLabel(status as ContactStatus).toLowerCase()} status.`
          }
          actions={(c) => [
            {
              label: "Edit",
              icon: "edit",
              onSelect: () => setForm({ contact: c }),
            },
            { label: "Delete", icon: "trash", onSelect: () => setDeleting(c) },
          ]}
        />
      )}
      <SidePanel
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        title={form?.contact ? `Edit ${form.contact.name}` : "Add contact"}
      >
        {form && (
          <ContactForm
            contact={form.contact}
            status={status === "all" ? "lead" : status}
            onDone={(saved) => {
              setForm(null);
              toast(
                form.contact ? `Saved ${saved.name}.` : `Added ${saved.name}.`,
              );
            }}
            onCancel={() => setForm(null)}
          />
        )}
      </SidePanel>
      {deleting && (
        <ConfirmDelete
          kind="contacts"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  );
}

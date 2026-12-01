import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { OrganizationForm } from "../components/OrganizationForm";
import { PageHeader } from "../components/PageHeader";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { money, number } from "../lib/format";
import styles from "./Pages.module.css";

export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

export function websiteLabel(website: string): string {
  return website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState<{ organization?: Organization } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<Organization | null>(null);

  const columns = useMemo<Column<Organization>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (o) => o.name,
        cell: (o) => (
          <Link
            to={`/organizations/${o.id}`}
            className={styles.nameCell}
            onClick={(e) => e.stopPropagation()}
          >
            {o.name}
          </Link>
        ),
      },
      { id: "industry", header: "Industry", value: (o) => o.industry },
      {
        id: "website",
        header: "Website",
        value: (o) => (o.website ? websiteLabel(o.website) : null),
        cell: (o) =>
          o.website && (
            <a
              className="link"
              href={websiteHref(o.website)}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              {websiteLabel(o.website)}
            </a>
          ),
      },
      {
        id: "contacts",
        header: "Contacts",
        value: (o) => o.contact_count,
        cell: (o) => number(o.contact_count),
        numeric: true,
      },
      {
        id: "deals",
        header: "Open deals",
        value: (o) => o.open_deal_count,
        cell: (o) => number(o.open_deal_count),
        numeric: true,
      },
      {
        id: "pipeline",
        header: "Open pipeline",
        value: (o) => o.open_pipeline_value,
        cell: (o) => money(o.open_pipeline_value),
        searchText: (o) => money(o.open_pipeline_value),
        numeric: true,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle="The companies you do business with"
      />
      {organizations.isPending && <div className="skeleton" />}
      {organizations.isError && (
        <p className="empty">
          Couldn't load the organizations. Is the server running?
        </p>
      )}
      {organizations.data && (
        <DataTable
          rows={organizations.data}
          columns={columns}
          getRowId={(o) => o.id}
          getRowLabel={(o) => o.name}
          noun={["organization", "organizations"]}
          onRowClick={(o) => navigate(`/organizations/${o.id}`)}
          addLabel="Add organization"
          onAdd={() => setForm({})}
          emptyText="No organizations yet. Add the first company you work with."
          actions={(o) => [
            {
              label: "Edit",
              icon: "edit",
              onSelect: () => setForm({ organization: o }),
            },
            { label: "Delete", icon: "trash", onSelect: () => setDeleting(o) },
          ]}
        />
      )}
      <SidePanel
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        title={
          form?.organization
            ? `Edit ${form.organization.name}`
            : "Add organization"
        }
      >
        {form && (
          <OrganizationForm
            organization={form.organization}
            onDone={(saved) => {
              setForm(null);
              toast(
                form.organization
                  ? `Saved ${saved.name}.`
                  : `Added ${saved.name}.`,
              );
            }}
            onCancel={() => setForm(null)}
          />
        )}
      </SidePanel>
      {deleting && (
        <ConfirmDelete
          kind="organizations"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  );
}

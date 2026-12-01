import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, StageBadge } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { DealForm } from "../components/DealForm";
import { PageHeader } from "../components/PageHeader";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { formatDate, money } from "../lib/format";
import { STAGES } from "../lib/stages";
import styles from "./Pages.module.css";

export function CloseDate({ deal }: { deal: Deal }) {
  if (!deal.close_date) return null;
  if (!deal.is_late) return <>{formatDate(deal.close_date)}</>;
  return (
    <span className={styles.lateDate}>
      <LateBadge />
      {formatDate(deal.close_date)}
    </span>
  );
}

export function DealsPage() {
  const deals = useDeals();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState<{ deal?: Deal } | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const columns = useMemo<Column<Deal>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (d) => d.name,
        cell: (d) => (
          <Link
            to={`/deals/${d.id}`}
            className={styles.nameCell}
            onClick={(e) => e.stopPropagation()}
          >
            {d.name}
          </Link>
        ),
      },
      {
        id: "organization",
        header: "Organization",
        value: (d) => d.organization_name,
      },
      {
        id: "contact",
        header: "Main contact",
        value: (d) => d.main_contact_name,
      },
      {
        id: "stage",
        header: "Stage",
        value: (d) => STAGES.indexOf(d.stage),
        searchText: (d) => d.stage,
        cell: (d) => <StageBadge stage={d.stage} />,
        numeric: false,
      },
      {
        id: "value",
        header: "Value",
        value: (d) => d.value,
        cell: (d) => money(d.value),
        searchText: (d) => money(d.value),
        numeric: true,
      },
      {
        id: "probability",
        header: "Probability",
        value: (d) => d.probability,
        cell: (d) => `${d.probability}%`,
        numeric: true,
      },
      {
        id: "expected",
        header: "Expected revenue",
        value: (d) => d.expected_revenue,
        cell: (d) => money(d.expected_revenue),
        numeric: true,
      },
      {
        id: "close",
        header: "Close date",
        value: (d) => d.close_date,
        cell: (d) => <CloseDate deal={d} />,
        searchText: (d) =>
          `${formatDate(d.close_date)}${d.is_late ? " late" : ""}`,
        numeric: true,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Deals"
        subtitle="Every potential sale, open and closed"
      />
      {deals.isPending && <div className="skeleton" />}
      {deals.isError && (
        <p className="empty">Couldn't load the deals. Is the server running?</p>
      )}
      {deals.data && (
        <DataTable
          rows={deals.data}
          columns={columns}
          getRowId={(d) => d.id}
          getRowLabel={(d) => d.name}
          noun={["deal", "deals"]}
          onRowClick={(d) => navigate(`/deals/${d.id}`)}
          addLabel="Add deal"
          onAdd={() => setForm({})}
          emptyText="No deals yet. Add one to start the pipeline."
          actions={(d) => [
            {
              label: "Edit",
              icon: "edit",
              onSelect: () => setForm({ deal: d }),
            },
            { label: "Delete", icon: "trash", onSelect: () => setDeleting(d) },
          ]}
        />
      )}
      <SidePanel
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        title={form?.deal ? `Edit ${form.deal.name}` : "Add deal"}
      >
        {form && (
          <DealForm
            deal={form.deal}
            onDone={(saved) => {
              setForm(null);
              toast(
                form.deal ? `Saved ${saved.name}.` : `Added ${saved.name}.`,
              );
            }}
            onCancel={() => setForm(null)}
          />
        )}
      </SidePanel>
      {deleting && (
        <ConfirmDelete
          kind="deals"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  );
}

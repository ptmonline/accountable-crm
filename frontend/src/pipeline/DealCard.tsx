import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Deal } from "../api/types";
import { LateBadge } from "../components/Badges";
import { formatDate, money } from "../lib/format";
import { isOpen } from "../lib/stages";
import styles from "./Pipeline.module.css";

/** What a card shows. Late cards are drawn in ink (black, or near-white in dark mode), with a "Late" badge and the close date in bold. */
export function DealCardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <p className={styles.cardName}>{deal.name}</p>
      <p className={styles.cardOrg}>{deal.organization_name}</p>
      <p className={styles.cardFigures}>
        <span className={styles.cardValue}>{money(deal.value)}</span>
        <span>{deal.probability}%</span>
      </p>
      <p className={styles.cardMeta}>
        <span className={deal.is_late ? styles.lateDate : undefined}>
          {deal.close_date
            ? `${isOpen(deal.stage) ? "Close" : "Closed"} ${formatDate(deal.close_date)}`
            : "No close date"}
        </span>
        {deal.is_late && <LateBadge onLateCard />}
      </p>
    </>
  );
}

export function cardClass(deal: Deal, extra = ""): string {
  return [styles.card, deal.is_late ? styles.late : "", extra].join(" ");
}

/** A card on the board: drag it with the mouse, or focus it and press space. Click to open the deal. */
export function DealCard({
  deal,
  onOpen,
}: {
  deal: Deal;
  onOpen: (deal: Deal) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cardClass(deal, isDragging ? styles.placeholder : "")}
      data-testid="deal-card"
      data-deal-id={deal.id}
      aria-label={`${deal.name}, ${deal.organization_name}, ${money(deal.value)}, ${deal.stage}${deal.is_late ? ", late" : ""}`}
      {...attributes}
      {...listeners}
      // dnd-kit's attributes set these too; stated here so the card is plainly a focusable button.
      role="button"
      tabIndex={0}
      aria-roledescription="deal card"
      onClick={() => onOpen(deal)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen(deal);
        listeners?.onKeyDown?.(event);
      }}
    >
      <DealCardBody deal={deal} />
    </div>
  );
}

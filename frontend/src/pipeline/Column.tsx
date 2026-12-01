import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Deal } from "../api/types";
import { Icon } from "../components/Icon";
import { money } from "../lib/format";
import { STAGE_COLORS, isOpen, type Stage, type Totals } from "../lib/stages";
import { DealCard } from "./DealCard";
import styles from "./Pipeline.module.css";

export const columnId = (stage: Stage) => `column:${stage}`;

export function Column({
  stage,
  deals,
  totals,
  onOpen,
  onAdd,
}: {
  stage: Stage;
  deals: Deal[];
  totals: Totals;
  onOpen: (deal: Deal) => void;
  onAdd: (stage: Stage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });
  const colors = STAGE_COLORS[stage];
  return (
    <section
      ref={setNodeRef}
      className={styles.column}
      aria-label={`${stage} column`}
      data-stage={stage}
    >
      <header
        className={`${styles.columnHead} ${stage === "Won" ? styles.wonHead : ""}`}
        style={{ background: colors.fill, color: colors.text }}
        data-testid={`column-head-${stage}`}
      >
        <h2 className={styles.columnTitle}>
          {stage}
          <span
            className={styles.columnCount}
            aria-label={`${totals.count} deals`}
          >
            {totals.count}
          </span>
        </h2>
        <span
          className={styles.columnValue}
          data-testid={`column-value-${stage}`}
        >
          {money(totals.value)}
        </span>
        <span
          className={styles.columnExpected}
          data-testid={`column-expected-${stage}`}
        >
          {money(totals.expected)} expected
        </span>
      </header>
      <SortableContext
        id={columnId(stage)}
        items={deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div
          className={`${styles.cards} ${isOver && deals.length === 0 ? styles.cardsOver : ""}`}
        >
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} onOpen={onOpen} />
          ))}
        </div>
      </SortableContext>
      {isOpen(stage) && (
        <button
          type="button"
          className={`btn btn-white ${styles.add}`}
          onClick={() => onAdd(stage)}
          aria-label={`Add deal in ${stage}`}
        >
          <Icon name="plus" />
          Add deal
        </button>
      )}
    </section>
  );
}

/** The board's order and totals, kept apart from the screen so they can be tested on their own. */
import type { Deal, Pipeline } from "../api/types";
import {
  OPEN_STAGES,
  STAGES,
  USUAL_PROBABILITY,
  expectedRevenue,
  isOpen,
  totals,
  type Stage,
  type Totals,
} from "../lib/stages";

export type Columns = Record<Stage, Deal[]>;

export interface MoveRequest {
  id: number;
  stage: Stage;
  before_id: number | null;
  after_id: number | null;
}

export function toColumns(pipeline: Pipeline): Columns {
  const columns = Object.fromEntries(
    STAGES.map((s) => [s, [] as Deal[]]),
  ) as Columns;
  for (const column of pipeline.columns)
    columns[column.stage] = [...column.deals];
  return columns;
}

export function findStage(columns: Columns, id: number): Stage | undefined {
  return STAGES.find((s) => columns[s].some((d) => d.id === id));
}

/** Puts a card at `index` in `stage`, taking it out of wherever it was. Changes nothing else. */
export function placeCard(
  columns: Columns,
  id: number,
  stage: Stage,
  index: number,
): Columns {
  const from = findStage(columns, id);
  if (!from) return columns;
  const deal = columns[from].find((d) => d.id === id)!;
  const next = { ...columns, [from]: columns[from].filter((d) => d.id !== id) };
  const target = [...next[stage]];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, deal);
  next[stage] = target;
  return next;
}

/** The deal after a move to `stage`, with the stage rules applied as the backend will. */
export function withStage(deal: Deal, stage: Stage, today: string): Deal {
  if (deal.stage === stage) return deal;
  const probability = USUAL_PROBABILITY[stage];
  const close_date =
    stage === "Won" || stage === "Lost" ? today : deal.close_date;
  return {
    ...deal,
    stage,
    probability,
    close_date,
    expected_revenue: expectedRevenue(deal.value, probability),
    is_late: isOpen(stage) && close_date !== null && close_date < today,
  };
}

/**
 * Finishes a move: given the order before the drag and the order on screen after the drop,
 * applies the stage rules to the moved card and works out its neighbours for the backend.
 * Returns null when the card ended where it started.
 */
export function finishMove(
  before: Columns,
  after: Columns,
  id: number,
  today: string,
): { columns: Columns; request: MoveRequest } | null {
  const fromStage = findStage(before, id);
  const toStage = findStage(after, id);
  if (!fromStage || !toStage) return null;
  const fromIndex = before[fromStage].findIndex((d) => d.id === id);
  const column = after[toStage];
  const index = column.findIndex((d) => d.id === id);
  if (fromStage === toStage && fromIndex === index) return null;

  const moved = withStage(column[index], toStage, today);
  const columns = {
    ...after,
    [toStage]: column.map((d) => (d.id === id ? moved : d)),
  };
  return {
    columns,
    request: {
      id,
      stage: toStage,
      before_id: column[index - 1]?.id ?? null,
      after_id: column[index + 1]?.id ?? null,
    },
  };
}

export function columnTotals(columns: Columns): Record<Stage, Totals> {
  return Object.fromEntries(
    STAGES.map((s) => [s, totals(columns[s])]),
  ) as Record<Stage, Totals>;
}

/** The board's header counts open deals only (decision 7). */
export function boardTotals(columns: Columns): Totals {
  return totals(OPEN_STAGES.flatMap((s) => columns[s]));
}

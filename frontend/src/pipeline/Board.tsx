import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type CollisionDetection,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Deal, Pipeline } from "../api/types";
import { STAGES, type Stage } from "../lib/stages";
import {
  boardTotals,
  columnTotals,
  findStage,
  finishMove,
  placeCard,
  toColumns,
  type Columns,
  type MoveRequest,
} from "./boardState";
import { Column, columnId } from "./Column";
import { DealCardBody, cardClass } from "./DealCard";
import styles from "./Pipeline.module.css";

/**
 * The board's order, owned in one place. Moves show at once (with the totals); the save
 * runs after, and a failed save puts everything back.
 */
export function useBoard(
  pipeline: Pipeline,
  save: (request: MoveRequest) => Promise<unknown>,
  onFail: () => void,
) {
  const [columns, setColumns] = useState<Columns>(() => toColumns(pipeline));
  const busy = useRef(0); // drags and saves in progress

  // Follow the server's data whenever nothing is in flight.
  useEffect(() => {
    if (busy.current === 0) setColumns(toColumns(pipeline));
  }, [pipeline]);

  /** Shows a card somewhere else while it's dragged. */
  const preview = useCallback((next: Columns) => setColumns(next), []);

  /** Ends a move: `before` is the order when the drag began, `after` the order at the drop. */
  const commit = useCallback(
    async (before: Columns, after: Columns, id: number) => {
      const result = finishMove(before, after, id, pipeline.today);
      if (!result) {
        setColumns(before);
        return;
      }
      setColumns(result.columns);
      busy.current += 1;
      try {
        await save(result.request);
      } catch {
        setColumns(before);
        onFail();
      } finally {
        busy.current -= 1;
      }
    },
    [pipeline.today, save, onFail],
  );

  const begin = useCallback(() => {
    busy.current += 1;
  }, []);
  const end = useCallback(() => {
    busy.current -= 1;
  }, []);

  const perColumn = useMemo(() => columnTotals(columns), [columns]);
  const board = useMemo(() => boardTotals(columns), [columns]);
  return { columns, perColumn, board, preview, commit, begin, end };
}

/**
 * With a pointer, the column under it decides where the card goes: the closest card in that
 * column, or the column itself when it's empty. With the keyboard, the closest corners decide.
 */
const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const columnHit = hits.find((h) => String(h.id).startsWith("column:"));
  if (!columnHit) return hits.length ? hits : closestCorners(args);
  const stage = String(columnHit.id).slice("column:".length);
  const cardsInColumn = args.droppableContainers.filter(
    (c) => c.data.current?.sortable?.containerId === `column:${stage}`,
  );
  if (cardsInColumn.length === 0) return [columnHit];
  return closestCenter({ ...args, droppableContainers: cardsInColumn });
};

function stageOf(columns: Columns, id: UniqueIdentifier): Stage | undefined {
  if (typeof id === "string" && id.startsWith("column:"))
    return id.slice("column:".length) as Stage;
  return findStage(columns, Number(id));
}

export function Board({
  board,
  onOpen,
  onAdd,
}: {
  board: ReturnType<typeof useBoard>;
  onOpen: (deal: Deal) => void;
  onAdd: (stage: Stage) => void;
}) {
  const { columns, perColumn, preview, commit, begin, end } = board;
  const [activeId, setActiveId] = useState<number | null>(null);
  const snapshot = useRef<Columns | null>(null);
  const justDropped = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const activeDeal =
    activeId === null
      ? null
      : (STAGES.flatMap((s) => columns[s]).find((d) => d.id === activeId) ??
        null);

  const onDragStart = ({ active }: DragStartEvent) => {
    begin();
    snapshot.current = columns;
    setActiveId(Number(active.id));
  };

  // Moving over another column moves the card there, so the placeholder shows where it will land.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const id = Number(active.id);
    const from = findStage(columns, id);
    const to = stageOf(columns, over.id);
    if (!from || !to || from === to) return;
    const overIndex = columns[to].findIndex((d) => d.id === Number(over.id));
    let index = overIndex < 0 ? columns[to].length : overIndex;
    const activeRect = active.rect.current.translated;
    if (
      overIndex >= 0 &&
      activeRect &&
      activeRect.top > over.rect.top + over.rect.height / 2
    )
      index += 1;
    preview(placeCard(columns, id, to, index));
  };

  const finish = (event: DragEndEvent | null) => {
    const before = snapshot.current;
    snapshot.current = null;
    setActiveId(null);
    justDropped.current = true;
    window.setTimeout(() => (justDropped.current = false), 0);
    end();
    if (!before) return;
    if (!event?.over) {
      preview(before);
      return;
    }
    const id = Number(event.active.id);
    const stage = findStage(columns, id)!;
    let after = columns;
    const overIndex = columns[stage].findIndex(
      (d) => d.id === Number(event.over!.id),
    );
    if (overIndex >= 0) after = placeCard(columns, id, stage, overIndex);
    void commit(before, after, id);
  };

  const open = (deal: Deal) => {
    if (!justDropped.current) onOpen(deal);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={finish}
      onDragCancel={() => finish(null)}
    >
      <div className={styles.board}>
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            deals={columns[stage]}
            totals={perColumn[stage]}
            onOpen={open}
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay>
        {activeDeal && (
          <div className={cardClass(activeDeal, styles.lifted)}>
            <DealCardBody deal={activeDeal} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

export { columnId };

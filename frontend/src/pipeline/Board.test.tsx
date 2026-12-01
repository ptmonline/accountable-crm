import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import type { Deal, Pipeline } from "../api/types";
import { STAGES, type Stage } from "../lib/stages";
import { DEAL } from "../test/utils";
import { useBoard } from "./Board";
import {
  boardTotals,
  columnTotals,
  finishMove,
  placeCard,
  toColumns,
} from "./boardState";

const TODAY = "2026-11-27";

const deal = (
  id: number,
  stage: Stage,
  value: number,
  extra: Partial<Deal> = {},
): Deal =>
  ({
    ...DEAL,
    id,
    name: `Deal ${id}`,
    stage,
    value,
    probability: {
      New: 10,
      Qualified: 25,
      Proposal: 50,
      Negotiation: 75,
      Won: 100,
      Lost: 0,
    }[stage],
    close_date: "2027-01-10",
    is_late: false,
    ...extra,
  }) as Deal;

function pipeline(): Pipeline {
  const deals = [
    deal(1, "New", 1000),
    deal(2, "Proposal", 10000),
    deal(3, "Proposal", 5001),
    deal(4, "Proposal", 3),
    deal(5, "Won", 7000, { close_date: "2026-11-02" }),
    deal(6, "Negotiation", 2000, { close_date: "2026-11-20", is_late: true }),
  ];
  return {
    today: TODAY,
    board: { count: 0, value: 0, expected: 0 },
    columns: STAGES.map((stage) => ({
      stage,
      count: 0,
      value: 0,
      expected: 0,
      deals: deals.filter((d) => d.stage === stage),
    })),
  };
}

const ids = (list: Deal[]) => list.map((d) => d.id);

test("a move within a column works out the new order and the neighbour ids", () => {
  const before = toColumns(pipeline());
  const after = placeCard(before, 4, "Proposal", 0);
  expect(ids(after.Proposal)).toEqual([4, 2, 3]);
  const result = finishMove(before, after, 4, TODAY)!;
  expect(result.request).toEqual({
    id: 4,
    stage: "Proposal",
    before_id: null,
    after_id: 2,
  });
  expect(result.columns.Proposal[0].probability).toBe(50); // unchanged within a column

  const middle = finishMove(
    before,
    placeCard(before, 2, "Proposal", 1),
    2,
    TODAY,
  )!;
  expect(middle.request).toEqual({
    id: 2,
    stage: "Proposal",
    before_id: 3,
    after_id: 4,
  });
});

test("a move to another column takes that stage's probability, and Won sets the close date", () => {
  const before = toColumns(pipeline());
  const toWon = finishMove(before, placeCard(before, 6, "Won", 0), 6, TODAY)!;
  expect(toWon.request).toEqual({
    id: 6,
    stage: "Won",
    before_id: null,
    after_id: 5,
  });
  const moved = toWon.columns.Won[0];
  expect([
    moved.stage,
    moved.probability,
    moved.close_date,
    moved.is_late,
  ]).toEqual(["Won", 100, TODAY, false]);

  const toEmpty = finishMove(
    before,
    placeCard(before, 1, "Qualified", 0),
    1,
    TODAY,
  )!;
  expect(toEmpty.request).toEqual({
    id: 1,
    stage: "Qualified",
    before_id: null,
    after_id: null,
  });
  expect(toEmpty.columns.Qualified[0].probability).toBe(25);
  expect(toEmpty.columns.Qualified[0].expected_revenue).toBe(250);
});

test("dropping a card where it started is not a move", () => {
  const before = toColumns(pipeline());
  expect(finishMove(before, before, 3, TODAY)).toBeNull();
});

test("column and board totals, the board counting open deals only", () => {
  const columns = toColumns(pipeline());
  expect(columnTotals(columns).Proposal).toEqual({
    count: 3,
    value: 15004,
    expected: 5000 + 2501 + 2,
  });
  expect(boardTotals(columns)).toEqual({
    count: 5,
    value: 18004,
    expected: 100 + 7503 + 1500,
  });
});

test("the totals change at once, before the save finishes", async () => {
  let finish!: () => void;
  const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  const data = pipeline();
  const onFail = vi.fn();
  const { result } = renderHook(() => useBoard(data, save, onFail));
  const before = result.current.columns;
  act(
    () =>
      void result.current.commit(
        before,
        placeCard(before, 1, "Proposal", 3),
        1,
      ),
  );
  expect(save).toHaveBeenCalledWith({
    id: 1,
    stage: "Proposal",
    before_id: 4,
    after_id: null,
  });
  expect(result.current.perColumn.Proposal).toEqual({
    count: 4,
    value: 16004,
    expected: 7503 + 500,
  });
  expect(result.current.perColumn.New.count).toBe(0);
  expect(result.current.board.expected).toBe(7503 + 500 + 1500);
  await act(async () => finish());
  expect(ids(result.current.columns.Proposal)).toEqual([2, 3, 4, 1]);
});

test("a failed save puts the card back and says so", async () => {
  const onFail = vi.fn();
  const save = vi.fn().mockRejectedValue(new Error("offline"));
  const data = pipeline();
  const { result } = renderHook(() => useBoard(data, save, onFail));
  const before = result.current.columns;
  await act(async () => {
    await result.current.commit(before, placeCard(before, 6, "Won", 0), 6);
  });
  expect(onFail).toHaveBeenCalled();
  expect(ids(result.current.columns.Won)).toEqual([5]);
  expect(ids(result.current.columns.Negotiation)).toEqual([6]);
  expect(result.current.columns.Negotiation[0].stage).toBe("Negotiation");
  expect(result.current.board.count).toBe(5);
});

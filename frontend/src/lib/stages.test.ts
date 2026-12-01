import {
  OPEN_STAGES,
  STAGES,
  STAGE_COLORS,
  USUAL_PROBABILITY,
  expectedRevenue,
  totals,
} from "./stages";

test("stage order and usual probabilities", () => {
  expect(STAGES).toEqual([
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
  expect(OPEN_STAGES).toEqual(["New", "Qualified", "Proposal", "Negotiation"]);
  expect(STAGES.map((s) => USUAL_PROBABILITY[s])).toEqual([
    10, 25, 50, 75, 100, 0,
  ]);
});

test("each stage is filled with its own stage token", () => {
  expect(STAGES.map((s) => STAGE_COLORS[s].fill)).toEqual([
    "var(--stage-new)",
    "var(--stage-qualified)",
    "var(--stage-proposal)",
    "var(--stage-negotiation)",
    "var(--stage-won)",
    "var(--stage-lost)",
  ]);
});

test("open stages take black text on yellow, Won and Lost take the ink pairings", () => {
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation"] as const)
    expect(STAGE_COLORS[stage].text).toBe("var(--on-yellow)");
  expect(STAGE_COLORS.Won.text).toBe("var(--on-ink)");
  expect(STAGE_COLORS.Lost.text).toBe("var(--ink)");
});

test("expected revenue rounds each deal like the backend", () => {
  expect(expectedRevenue(48500, 25)).toBe(12125);
  expect(expectedRevenue(10, 25)).toBe(3);
  expect(expectedRevenue(9, 10)).toBe(1);
  expect(expectedRevenue(14, 10)).toBe(1);
  expect(expectedRevenue(2001, 50)).toBe(1001);
  expect(expectedRevenue(10, 75)).toBe(8);
});

test("totals round each deal, then sum", () => {
  const deals = [
    { value: 10, probability: 25 },
    { value: 10, probability: 25 },
    { value: 9, probability: 10 },
  ];
  expect(totals(deals)).toEqual({ count: 3, value: 29, expected: 7 });
  expect(totals([])).toEqual({ count: 0, value: 0, expected: 0 });
  // The same figures as backend/tests/test_api_pipeline.py
  expect(
    totals([
      { value: 10000, probability: 50 },
      { value: 5001, probability: 50 },
      { value: 3, probability: 50 },
    ]).expected,
  ).toBe(7503);
});

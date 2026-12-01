/** The pipeline stages, their usual probabilities and colors, and expected revenue. */

export const STAGES = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
];

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

/** Fill and text color per stage (decision 3): light to strong yellow, Won black, Lost grey. */
export const STAGE_COLORS: Record<Stage, { fill: string; text: string }> = {
  New: { fill: "#FFEFA8", text: "#0A0A0A" },
  Qualified: { fill: "#FFE066", text: "#0A0A0A" },
  Proposal: { fill: "#FFD21F", text: "#0A0A0A" },
  Negotiation: { fill: "#F5B800", text: "#0A0A0A" },
  Won: { fill: "#0A0A0A", text: "#FFFFFF" },
  Lost: { fill: "#D4D4D4", text: "#0A0A0A" },
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

/** value × probability, rounded to whole dollars with halves up: the same rule as the backend. */
export function expectedRevenue(value: number, probability: number): number {
  return Math.floor((value * probability + 50) / 100);
}

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

/** Count, value and expected revenue of a list of deals: each deal rounded, then summed. */
export function totals(
  deals: { value: number; probability: number }[],
): Totals {
  return deals.reduce(
    (sum, d) => ({
      count: sum.count + 1,
      value: sum.value + d.value,
      expected: sum.expected + expectedRevenue(d.value, d.probability),
    }),
    { count: 0, value: 0, expected: 0 },
  );
}

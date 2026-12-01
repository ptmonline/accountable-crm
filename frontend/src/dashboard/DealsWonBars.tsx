import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import type { Dashboard } from "../api/types";
import { monthLabel, monthLongLabel } from "../lib/format";
import styles from "./Dashboard.module.css";

function CountTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: { month: string; count: number } }[];
}) {
  if (!active || !payload?.length) return null;
  const { month, count } = payload[0].payload;
  return (
    <div className={styles.tooltip}>
      {monthLongLabel(month)}
      <b>{count === 1 ? "1 deal won" : `${count} deals won`}</b>
    </div>
  );
}

/** Black bars with their counts above; the current month in yellow. */
export function DealsWonBars({
  data,
}: {
  data: Dashboard["won_count_by_month"];
}) {
  const last = data.length - 1;
  return (
    <section className="panel" aria-labelledby="won-heading">
      <h2 className="panel-title" id="won-heading">
        Deals won by month
      </h2>
      <p className="panel-subtitle">Number of deals, past 12 months</p>
      <div
        className={styles.barChart}
        role="img"
        aria-label={`Deals won by month: ${data.map((d) => `${monthLabel(d.month)} ${d.count}`).join(", ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 22, right: 0, bottom: 0, left: 0 }}
            barCategoryGap="28%"
          >
            <XAxis
              dataKey="month"
              tickFormatter={(m: string) => monthLabel(m)}
              tick={{
                fill: "var(--ink-muted)",
                fontSize: 10,
                fontFamily: "JetBrains Mono",
              }}
              axisLine={{ stroke: "var(--grid)" }}
              tickLine={false}
              interval={0}
            />
            <Tooltip
              content={<CountTooltip />}
              cursor={{ fill: "var(--yellow-50)" }}
            />
            <Bar
              dataKey="count"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
              minPointSize={2}
            >
              {data.map((d, i) => (
                <Cell
                  key={d.month}
                  fill={i === last ? "var(--yellow-300)" : "var(--ink)"}
                />
              ))}
              <LabelList
                dataKey="count"
                position="top"
                fill="var(--ink)"
                fontSize={12}
                fontWeight={600}
                fontFamily="JetBrains Mono"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

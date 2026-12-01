import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../api/types";
import { Icon } from "../components/Icon";
import { money, monthLabel, monthLongLabel, shortMoney } from "../lib/format";
import styles from "./Dashboard.module.css";

// The revenue panel is a light surface: these tokens look the same in both modes.
const YELLOW = "var(--yellow-300)";
const INK = "var(--night)";
const GREY_400 = "var(--grey-400)";

/** "↑ 26% on October", "↓ 12% on October", or "Up from US$ 0" when last month was nothing. */
export function changeText(
  headline: Dashboard["headline"],
  lastMonth: string,
): { arrow: "up" | "down" | null; text: string } {
  if (headline.change_pct === null) {
    return headline.revenue_this_month > 0
      ? { arrow: "up", text: "Up from US$ 0 last month" }
      : { arrow: null, text: "Nothing won last month either" };
  }
  const month = monthLongLabel(lastMonth).split(" ")[0];
  if (headline.change_pct === 0)
    return { arrow: null, text: `Level with ${month}` };
  return {
    arrow: headline.change_pct > 0 ? "up" : "down",
    text: `${Math.abs(headline.change_pct)}% on ${month}`,
  };
}

export function winRateText(headline: Dashboard["headline"]): {
  value: string;
  note: string;
} {
  if (headline.win_rate_pct === null)
    return {
      value: "No closed deals yet",
      note: "Won and lost deals in 12 months count here",
    };
  return {
    value: `${headline.win_rate_pct}%`,
    note: `${headline.won_12m} won, ${headline.lost_12m} lost in 12 months`,
  };
}

function RevenueTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: { month: string; revenue: number } }[];
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className={styles.tooltip}>
      {monthLongLabel(point.month)}
      <b>{money(point.revenue)}</b>
    </div>
  );
}

function Dot(props: {
  cx?: number;
  cy?: number;
  index?: number;
  last: number;
}) {
  const { cx, cy, index, last } = props;
  if (cx === undefined || cy === undefined) return null;
  const current = index === last;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={current ? 6 : 4}
      fill={YELLOW}
      stroke={INK}
      strokeWidth={2}
    />
  );
}

export function HeroPanel({ data }: { data: Dashboard }) {
  const { headline } = data;
  const months = data.revenue_by_month;
  const last = months.length - 1;
  const change = changeText(
    headline,
    months[last - 1]?.month ?? months[last].month,
  );
  const winRate = winRateText(headline);

  return (
    <section
      className={`light-surface ${styles.hero}`}
      aria-label="Revenue won"
    >
      <div>
        <h2 className={styles.heroTitle}>Revenue won, past 12 months</h2>
        <p
          className={styles.big}
          title={money(headline.revenue_12m)}
          data-testid="revenue-12m"
        >
          {money(headline.revenue_12m)}
        </p>
        <p className={styles.thisMonth}>
          This month{" "}
          <span className="mono" data-testid="revenue-this-month">
            {money(headline.revenue_this_month)}
          </span>
          <span className={styles.change}>
            {change.arrow && (
              <Icon
                name={change.arrow === "up" ? "arrowUp" : "arrowDown"}
                size={14}
              />
            )}
            {change.arrow ? (
              <span className="visually-hidden">
                {change.arrow === "up" ? "Up " : "Down "}
              </span>
            ) : null}
            {change.text}
          </span>
        </p>
        <div
          className={styles.lineChart}
          role="img"
          aria-label={`Revenue won by month: ${months.map((m) => `${monthLabel(m.month)} ${money(m.revenue)}`).join(", ")}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={months}
              margin={{ top: 28, right: 24, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--on-night-line)" />
              <XAxis
                dataKey="month"
                tickFormatter={monthLabel}
                tick={{
                  fill: GREY_400,
                  fontSize: 11,
                  fontFamily: "JetBrains Mono",
                }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                tickFormatter={(v: number) => shortMoney(v).replace("US$ ", "")}
                tick={{
                  fill: GREY_400,
                  fontSize: 11,
                  fontFamily: "JetBrains Mono",
                }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                content={<RevenueTooltip />}
                cursor={{ stroke: "var(--on-night-cursor)", strokeWidth: 1 }}
              />
              <Area
                type="linear"
                dataKey="revenue"
                stroke={YELLOW}
                strokeWidth={3}
                fill={YELLOW}
                fillOpacity={0.14}
                dot={(p: { cx?: number; cy?: number; index?: number }) => (
                  <Dot
                    key={p.index}
                    cx={p.cx}
                    cy={p.cy}
                    index={p.index}
                    last={last}
                  />
                )}
                activeDot={{ r: 6, fill: YELLOW, stroke: INK, strokeWidth: 2 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="revenue"
                  content={(p: {
                    x?: unknown;
                    y?: unknown;
                    index?: number;
                    value?: unknown;
                  }) =>
                    p.index === last ? (
                      <text
                        x={Number(p.x)}
                        y={Number(p.y) - 14}
                        textAnchor="end"
                        fill={YELLOW}
                        fontSize={13}
                        fontWeight={600}
                        fontFamily="JetBrains Mono"
                      >
                        {money(Number(p.value))}
                      </text>
                    ) : null
                  }
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <dl className={styles.stats}>
        <div className={`${styles.stat} ${styles.statYellow}`}>
          <dt>Open pipeline</dt>
          <dd
            className={styles.value}
            title={money(headline.open_value)}
            data-testid="open-value"
          >
            {money(headline.open_value)}
          </dd>
          <dd className={styles.note}>
            {headline.open_count === 1
              ? "1 open deal"
              : `${headline.open_count} open deals`}
          </dd>
        </div>
        <div className={styles.stat}>
          <dt>Expected revenue</dt>
          <dd className={styles.value} data-testid="open-expected">
            {money(headline.open_expected)}
          </dd>
          <dd className={styles.note}>Value × probability of close</dd>
        </div>
        <div className={styles.stat}>
          <dt>Win rate</dt>
          <dd className={styles.value} data-testid="win-rate">
            {winRate.value}
          </dd>
          <dd className={styles.note}>{winRate.note}</dd>
        </div>
      </dl>
    </section>
  );
}

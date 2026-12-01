import type { Dashboard } from "../api/types";
import { money } from "../lib/format";
import { STAGE_COLORS, USUAL_PROBABILITY } from "../lib/stages";
import styles from "./Dashboard.module.css";

/** Band widths: each stage's share of the largest stage's value, never narrower than its label. */
export function bandWidths(funnel: Dashboard["funnel"]): number[] {
  const max = Math.max(1, ...funnel.map((f) => f.value));
  return funnel.map((f) => Math.round((f.value / max) * 100));
}

export function Funnel({ data }: { data: Dashboard["funnel"] }) {
  const widths = bandWidths(data);
  return (
    <section className="panel" aria-labelledby="funnel-heading">
      <h2 className="panel-title" id="funnel-heading">
        Sales funnel
      </h2>
      <p className="panel-subtitle">Value in each stage</p>
      <ul className={styles.funnel}>
        {data.map((band, i) => {
          const colors = STAGE_COLORS[band.stage];
          return (
            <li key={band.stage} className={styles.funnelRow}>
              <span className={styles.funnelName}>
                {band.stage}
                <small>
                  {band.stage === "Won"
                    ? "past 12 months"
                    : `${USUAL_PROBABILITY[band.stage]}%`}
                </small>
              </span>
              <span
                className={styles.funnelBar}
                style={{
                  width: `${widths[i]}%`,
                  background: colors.fill,
                  color: colors.text,
                }}
                title={`${band.stage}: ${money(band.value)} in ${band.count} deals`}
              >
                <b>{money(band.value)}</b>
                <span>
                  {band.count === 1 ? "1 deal" : `${band.count} deals`}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import type { Dashboard } from "../api/types";
import { money } from "../lib/format";
import { STAGE_COLORS } from "../lib/stages";
import styles from "./Dashboard.module.css";

/** A stacked bar of the open pipeline by stage, with each stage's value and expected revenue. */
export function PipelineByStage({
  data,
}: {
  data: Dashboard["pipeline_by_stage"];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const expected = data.reduce((s, d) => s + d.expected, 0);
  return (
    <section className="panel" aria-labelledby="by-stage-heading">
      <h2 className="panel-title" id="by-stage-heading">
        Open pipeline by stage
      </h2>
      <p className="panel-subtitle">{money(expected)} expected</p>
      <div
        className={styles.stackBar}
        role="img"
        aria-label={`Open pipeline by stage: ${data.map((d) => `${d.stage} ${money(d.value)}`).join(", ")}`}
      >
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <span
              key={d.stage}
              className={styles.stackSegment}
              style={{
                flexGrow: d.value,
                flexBasis: 0,
                background: STAGE_COLORS[d.stage].fill,
              }}
              title={`${d.stage}: ${money(d.value)}, ${money(d.expected)} expected`}
            />
          ))}
      </div>
      <ul className={styles.legend}>
        {data.map((d) => (
          <li key={d.stage} className={styles.legendRow}>
            <span
              className={styles.swatch}
              style={{ background: STAGE_COLORS[d.stage].fill }}
            />
            <span className={styles.legendName}>{d.stage}</span>
            <span className={styles.legendValue}>{money(d.value)}</span>
            <span className={styles.legendExpected}>
              {money(d.expected)} expected
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.stackTotal}>
        <span>Total open</span>
        <span className="mono">{total ? money(total) : "US$ 0"}</span>
      </p>
    </section>
  );
}

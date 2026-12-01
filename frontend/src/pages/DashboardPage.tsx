import { Link } from "react-router";
import { useDashboard } from "../api/hooks";
import { Icon } from "../components/Icon";
import { PageHeader } from "../components/PageHeader";
import { DealsWonBars } from "../dashboard/DealsWonBars";
import { FollowUps } from "../dashboard/FollowUps";
import { Funnel } from "../dashboard/Funnel";
import { HeroPanel } from "../dashboard/HeroPanel";
import { PipelineByStage } from "../dashboard/PipelineByStage";
import { RecentActivity } from "../dashboard/RecentActivity";
import styles from "../dashboard/Dashboard.module.css";
import { formatLongDate, plural } from "../lib/format";
import { greeting } from "../lib/greeting";

export function DashboardPage() {
  const dashboard = useDashboard();
  const data = dashboard.data;
  const overdue = data?.follow_ups.overdue.length ?? 0;

  return (
    <>
      <PageHeader
        title={greeting()}
        subtitle={
          data ? (
            <>
              {formatLongDate(data.today)} ·{" "}
              {overdue === 0
                ? "No follow-ups overdue"
                : `${plural(overdue, "follow-up")} overdue`}
            </>
          ) : (
            "Loading today's figures…"
          )
        }
        actions={
          <Link to="/pipeline" className="btn btn-primary">
            <Icon name="board" />
            Open pipeline
          </Link>
        }
      />
      {dashboard.isError && (
        <p className="empty">
          Couldn't load the dashboard. Is the server running?
        </p>
      )}
      {!data && !dashboard.isError && (
        <div className="skeleton" style={{ minHeight: 420 }} />
      )}
      {data && (
        <>
          <HeroPanel data={data} />
          <div className={styles.row3}>
            <DealsWonBars data={data.won_count_by_month} />
            <Funnel data={data.funnel} />
            <PipelineByStage data={data.pipeline_by_stage} />
          </div>
          <div className={styles.row2}>
            <FollowUps
              data={data.follow_ups}
              today={data.today}
              key={data.today}
            />
            <RecentActivity data={data.recent_activity} today={data.today} />
          </div>
        </>
      )}
    </>
  );
}

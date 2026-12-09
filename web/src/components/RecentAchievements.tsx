import { useState } from "react";
import { useApi } from "../lib/api.ts";
import { formatDateTime, timeAgo } from "../lib/format.ts";
import type { RecentAchievements as Data } from "../lib/types.ts";
import { AchievementRow } from "./AchievementRow.tsx";
import { BadgeGrid } from "./BadgeGrid.tsx";
import { Empty, ErrorState } from "./States.tsx";
import { t, tn } from "../i18n/index.ts";

const RANGES = [
  { label: t("recent.range30"), empty: t("recent.empty30"), minutes: 30 * 24 * 60 },
  { label: t("recent.range365"), empty: t("recent.emptyYear"), minutes: 365 * 24 * 60 },
] as const;

const keyOf = (a: Data[number]) => `${a.achievementId}-${a.date}`;

/** Logros recientes en cuadrícula de badges; al tocar uno se ve su detalle debajo. */
export function RecentAchievements({ username }: { username: string }) {
  const [range, setRange] = useState(0);
  const { data, error, loading, reload } = useApi<Data>(
    `/users/${encodeURIComponent(username)}/recent-achievements?minutes=${RANGES[range].minutes}`,
  );

  return (
    <section aria-labelledby="recent-title" className="recent">
      <div className="section-head">
        <h2 id="recent-title" className="section-title display">
          {t("recent.title")}
        </h2>
        <div className="segmented" role="group" aria-label={t("recent.period")}>
          {RANGES.map((r, i) => (
            <button key={r.label} type="button" aria-pressed={range === i} onClick={() => setRange(i)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <GridSkeleton />
      ) : data && data.length === 0 ? (
        <Empty>
          <span>{RANGES[range].empty}</span>
          {range === 0 && (
            <button type="button" className="btn btn-outline" onClick={() => setRange(1)}>
              {t("recent.showYear")}
            </button>
          )}
        </Empty>
      ) : data ? (
        <>
          <p className="subtle grid-hint">{tn("recent.hint", data.length)}</p>
          <BadgeGrid
            key={range}
            items={data.map((a) => ({
              key: keyOf(a),
              badgeName: a.badgeName,
              label: `${a.title} — ${a.gameTitle}`,
              hardcore: a.hardcoreMode,
            }))}
            renderDetail={(k) => {
              const a = data.find((x) => keyOf(x) === k)!;
              return (
                <AchievementRow
                  as="div"
                  badgeName={a.badgeName}
                  title={a.title}
                  description={a.description}
                  points={a.points}
                  hardcore={a.hardcoreMode}
                  meta={
                    <>
                      {a.gameTitle} · <span className="console">{a.consoleName}</span> ·{" "}
                      <time title={formatDateTime(a.date)}>{timeAgo(a.date)}</time>
                    </>
                  }
                />
              );
            }}
          />
        </>
      ) : null}
    </section>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="badge-grid" role="status" aria-label={t("recent.loading")}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="badge-tile skeleton" />
      ))}
    </div>
  );
}

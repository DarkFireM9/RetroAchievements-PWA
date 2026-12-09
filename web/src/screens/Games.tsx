import { useEffect, useRef, useState } from "react";
import { useApi } from "../lib/api.ts";
import { formatDateTime, formatNumber, media, timeAgo } from "../lib/format.ts";
import type { GameDetail, RecentGames } from "../lib/types.ts";
import { AchievementRow } from "../components/AchievementRow.tsx";
import { ChevronIcon } from "../components/Icons.tsx";
import { RecentAchievements } from "../components/RecentAchievements.tsx";
import { Empty, ErrorState, Loading } from "../components/States.tsx";
import { BadgeGrid } from "../components/BadgeGrid.tsx";
import { GridSkeleton } from "../components/RecentAchievements.tsx";
import { t } from "../i18n/index.ts";

export function Games({ username }: { username: string }) {
  const u = encodeURIComponent(username);
  const { data, error, loading, reload } = useApi<RecentGames>(`/users/${u}/recent-games?count=5`);
  // Un juego abierto a la vez: mantiene la lista corta en móvil.
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <section className="screen" aria-labelledby="games-title">
      <h2 id="games-title" className="section-title display">
        {t("games.title")}
      </h2>

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading rows={5} label={t("games.loading")} />
      ) : data && data.length === 0 ? (
        <Empty>{t("games.empty")}</Empty>
      ) : (
        <ul className="list">
          {data?.map((g) => (
            <GameItem
              key={g.gameId}
              username={u}
              game={g}
              open={openId === g.gameId}
              onToggle={() => setOpenId((id) => (id === g.gameId ? null : g.gameId))}
            />
          ))}
        </ul>
      )}

      <RecentAchievements username={username} />
    </section>
  );
}

function GameItem({
  username,
  game: g,
  open,
  onToggle,
}: {
  username: string;
  game: RecentGames[number];
  open: boolean;
  onToggle: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const total = g.achievementsTotal || 0;
  const pct = total ? Math.round((g.numAchieved / total) * 100) : 0;
  const bodyId = `game-${g.gameId}`;

  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  return (
    <li ref={ref} className="card game" data-open={open}>
      <button type="button" className="game-head" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <img className="game-icon" src={media(g.imageIcon)} alt="" width={64} height={64} loading="lazy" />
        <div style={{ minWidth: 0 }}>
          <p className="game-title">{g.title}</p>
          <p className="game-sub">
            <span className="console">{g.consoleName}</span> · <time title={formatDateTime(g.lastPlayed)}>{timeAgo(g.lastPlayed)}</time>
          </p>
          {total > 0 ? (
            <>
              <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("games.progress")}>
                <span style={{ width: `${pct}%` }} />
              </div>
              <div className="game-count">
                {t("games.count", { done: g.numAchieved, total, pct })}
                {g.numAchievedHardcore > 0 && <span className="tag">HC {g.numAchievedHardcore}</span>}
              </div>
            </>
          ) : (
            <div className="game-count">{t("games.noAchievements")}</div>
          )}
        </div>
        <ChevronIcon className="chev" />
      </button>

      {open && (
        <div id={bodyId} className="game-body">
          <GameAchievements username={username} gameId={g.gameId} />
        </div>
      )}
    </li>
  );
}

function GameAchievements({ username, gameId }: { username: string; gameId: number }) {
  const { data, error, loading, reload } = useApi<GameDetail>(`/users/${username}/games/${gameId}`);

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <GridSkeleton count={10} />;
  if (!data) return null;

  const achievements = Object.values(data.achievements).sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
  if (achievements.length === 0) return <Empty>{t("games.gameNoAchievements")}</Empty>;

  const earnedPoints = achievements.reduce((s, a) => s + (a.dateEarned || a.dateEarnedHardcore ? a.points : 0), 0);
  const totalPoints = achievements.reduce((s, a) => s + a.points, 0);

  return (
    <>
      <div className="game-summary">
        <span>
          {t("games.unlockedCount", { done: data.numAwardedToUser, total: data.numAchievements })}
        </span>
        <span>
          {formatNumber(earnedPoints)}/{formatNumber(totalPoints)} pts
        </span>
        {data.numAwardedToUserHardcore > 0 && <span>{data.numAwardedToUserHardcore} hardcore</span>}
      </div>
      <BadgeGrid
        items={achievements.map((a) => ({
          key: String(a.id),
          badgeName: a.badgeName,
          label: a.title,
          locked: !(a.dateEarnedHardcore || a.dateEarned),
          hardcore: Boolean(a.dateEarnedHardcore),
        }))}
        renderDetail={(k) => {
          const a = achievements.find((x) => String(x.id) === k)!;
          const earned = a.dateEarnedHardcore || a.dateEarned;
          return (
            <AchievementRow
              as="div"
              badgeName={a.badgeName}
              title={a.title}
              description={a.description}
              points={a.points}
              locked={!earned}
              hardcore={Boolean(a.dateEarnedHardcore)}
              meta={
                earned ? (
                  <>
                    {t("games.unlockedAt")} <time title={formatDateTime(earned)}>{timeAgo(earned)}</time>
                  </>
                ) : (
                  t("games.locked")
                )
              }
            />
          );
        }}
      />
    </>
  );
}

import { useApi } from "../lib/api.ts";
import { formatDate, formatDateTime, formatNumber, media, parseGameTitle, timeAgo } from "../lib/format.ts";
import type { ProfileResponse } from "../lib/types.ts";
import { ErrorState, Loading } from "../components/States.tsx";
import { locale, t } from "../i18n/index.ts";

// En RA el rango del sitio requiere un mínimo de puntos (hardcore).
const MIN_RANK_POINTS = 250;

export function Profile({ username, onLogout }: { username: string; onLogout: () => void }) {
  const { data, error, loading, reload } = useApi<ProfileResponse>(`/users/${encodeURIComponent(username)}/profile`);

  return (
    <section className="screen stack" aria-label={t("tab.profile")}>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading rows={3} label={t("profile.loading")} />
      ) : data ? (
        <ProfileBody data={data} />
      ) : null}

      <button type="button" className="btn btn-danger btn-block" onClick={onLogout}>
        {t("profile.logout")}
      </button>
    </section>
  );
}

function ProfileBody({ data: { profile: p, summary: s, stats } }: { data: ProfileResponse }) {
  const online = s.status?.toLowerCase() === "online";
  const rank =
    s.rank != null
      ? `#${formatNumber(s.rank)}`
      : p.totalPoints < MIN_RANK_POINTS
        ? "—"
        : t("profile.noRank");
  const rankNote =
    s.rank != null
      ? t("profile.rankOf", { total: formatNumber(s.totalRanked) })
      : p.totalPoints < MIN_RANK_POINTS
        ? t("profile.rankRequires", { n: MIN_RANK_POINTS })
        : undefined;

  return (
    <>
      <article className="profile-hero">
        <div className="profile-banner">
          <img className="profile-pic" src={media(p.userPic)} alt="" width={104} height={104} />
          <div className="profile-id">
            <h2 className="profile-name display" style={{ "--chars": p.user.length } as React.CSSProperties}>
              {p.user}
            </h2>
            {p.motto && <p className="profile-motto">“{p.motto}”</p>}
          </div>
        </div>
        <div className="profile-foot">
          <span>
            <span className={`status-dot${online ? " online" : ""}`} aria-hidden />
            {online ? t("profile.online") : t("profile.offline")}
          </span>
          <span className="subtle">{t("profile.memberSince", { date: formatDate(p.memberSince) })}</span>
        </div>
      </article>

      <dl className="stats">
        <div className="card stat">
          <dt>{t("common.points")}</dt>
          <dd>
            {formatNumber(p.totalPoints)}
            <small>RetroPoints {formatNumber(p.totalTruePoints)}</small>
          </dd>
        </div>
        <div className="card stat">
          <dt>{t("profile.rank")}</dt>
          <dd>
            {rank}
            {rankNote && <small>{rankNote}</small>}
          </dd>
        </div>
        <div className="card stat">
          <dt>{t("profile.casualPoints")}</dt>
          <dd>{formatNumber(p.totalSoftcorePoints)}</dd>
        </div>
        <div className="card stat">
          <dt>{t("profile.lastActivity")}</dt>
          <dd style={{ fontSize: "1.35rem" }}>
            <time title={formatDateTime(s.richPresenceMsgDate)}>{timeAgo(s.richPresenceMsgDate)}</time>
          </dd>
        </div>
      </dl>

      {(s.lastGame || p.richPresenceMsg) && (
        <section aria-labelledby="last-played">
          <h3 id="last-played" className="subhead">
            {t("profile.recentlyPlayed")}{" "}
            <time className="subtle" title={formatDateTime(s.richPresenceMsgDate)}>
              {timeAgo(s.richPresenceMsgDate)}
            </time>
          </h3>
          <div className="card last-game">
            {s.lastGame && (
              <div className="last-game-head">
                <img className="set-icon" src={media(s.lastGame.imageIcon)} alt="" width={48} height={48} />
                <div style={{ minWidth: 0 }}>
                  <p className="set-title">{parseGameTitle(s.lastGame.title).title}</p>
                  {s.lastGame.consoleName && <p className="console last-game-console">{s.lastGame.consoleName}</p>}
                </div>
              </div>
            )}
            {p.richPresenceMsg && <p className="last-game-status">{p.richPresenceMsg}</p>}
          </div>
        </section>
      )}

      {stats && (
        <section aria-labelledby="player-stats">
          <h3 id="player-stats" className="subhead">
            {t("profile.stats")}
          </h3>
          <dl className="card info">
            <div>
              <dt>{t("profile.achUnlocked")}</dt>
              <dd>{formatNumber(stats.achievementsHardcore)}</dd>
            </div>
            <div>
              <dt>{t("profile.achUnlockedCasual")}</dt>
              <dd>{formatNumber(stats.achievementsCasual)}</dd>
            </div>
            <div>
              <dt>RetroRatio</dt>
              <dd>{p.totalPoints > 0 ? (p.totalTruePoints / p.totalPoints).toFixed(2) : "—"}</dd>
            </div>
            <div>
              <dt>{t("profile.gamesStarted")}</dt>
              <dd>{formatNumber(stats.gamesStarted)}</dd>
            </div>
            <div>
              <dt>{t("profile.gamesBeaten")}</dt>
              <dd>
                {formatNumber(stats.gamesBeaten)}{" "}
                <span className="subtle">({percent(stats.gamesBeaten, stats.gamesStarted)})</span>
              </dd>
            </div>
            <div>
              <dt>{t("profile.gamesMastered")}</dt>
              <dd>{formatNumber(stats.gamesMastered)}</dd>
            </div>
          </dl>
          {stats.partial && <p className="subtle">{t("profile.partial")}</p>}
        </section>
      )}
    </>
  );
}

const pct = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = (part: number, total: number) => pct.format(total > 0 ? part / total : 0);

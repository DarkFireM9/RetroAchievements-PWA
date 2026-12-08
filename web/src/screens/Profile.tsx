import { useApi } from "../lib/api.ts";
import { formatDate, formatDateTime, formatNumber, media, parseGameTitle, timeAgo } from "../lib/format.ts";
import type { ProfileResponse } from "../lib/types.ts";
import { ErrorState, Loading } from "../components/States.tsx";

// En RA el rango del sitio requiere un mínimo de puntos (hardcore).
const MIN_RANK_POINTS = 250;

export function Profile({ username, onLogout }: { username: string; onLogout: () => void }) {
  const { data, error, loading, reload } = useApi<ProfileResponse>(`/users/${encodeURIComponent(username)}/profile`);

  return (
    <section className="screen stack" aria-label="Perfil">
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading rows={3} label="Cargando perfil…" />
      ) : data ? (
        <ProfileBody data={data} />
      ) : null}

      <button type="button" className="btn btn-danger btn-block" onClick={onLogout}>
        Cerrar sesión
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
        : "Sin rango";
  const rankNote =
    s.rank != null
      ? `de ${formatNumber(s.totalRanked)}`
      : p.totalPoints < MIN_RANK_POINTS
        ? `Requiere ${MIN_RANK_POINTS} pts`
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
            {online ? "En línea" : "Desconectado"}
          </span>
          <span className="subtle">Miembro desde {formatDate(p.memberSince)}</span>
        </div>
      </article>

      <dl className="stats">
        <div className="card stat">
          <dt>Puntos</dt>
          <dd>
            {formatNumber(p.totalPoints)}
            <small>RetroPoints {formatNumber(p.totalTruePoints)}</small>
          </dd>
        </div>
        <div className="card stat">
          <dt>Rango</dt>
          <dd>
            {rank}
            {rankNote && <small>{rankNote}</small>}
          </dd>
        </div>
        <div className="card stat">
          <dt>Puntos casual</dt>
          <dd>{formatNumber(p.totalSoftcorePoints)}</dd>
        </div>
        <div className="card stat">
          <dt>Última actividad</dt>
          <dd style={{ fontSize: "1.35rem" }}>
            <time title={formatDateTime(s.richPresenceMsgDate)}>{timeAgo(s.richPresenceMsgDate)}</time>
          </dd>
        </div>
      </dl>

      {(s.lastGame || p.richPresenceMsg) && (
        <section aria-labelledby="last-played">
          <h3 id="last-played" className="subhead">
            Jugado recientemente{" "}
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
            Estadísticas
          </h3>
          <dl className="card info">
            <div>
              <dt>Logros desbloqueados</dt>
              <dd>{formatNumber(stats.achievementsHardcore)}</dd>
            </div>
            <div>
              <dt>Logros desbloqueados (casual)</dt>
              <dd>{formatNumber(stats.achievementsCasual)}</dd>
            </div>
            <div>
              <dt>RetroRatio</dt>
              <dd>{p.totalPoints > 0 ? (p.totalTruePoints / p.totalPoints).toFixed(2) : "—"}</dd>
            </div>
            <div>
              <dt>Juegos empezados</dt>
              <dd>{formatNumber(stats.gamesStarted)}</dd>
            </div>
            <div>
              <dt>Juegos terminados</dt>
              <dd>
                {formatNumber(stats.gamesBeaten)}{" "}
                <span className="subtle">({percent(stats.gamesBeaten, stats.gamesStarted)})</span>
              </dd>
            </div>
            <div>
              <dt>Juegos masterizados</dt>
              <dd>{formatNumber(stats.gamesMastered)}</dd>
            </div>
          </dl>
          {stats.partial && <p className="subtle">Cuenta con muchos juegos: totales calculados sobre los primeros 5000.</p>}
        </section>
      )}
    </>
  );
}

const pct = new Intl.NumberFormat("es", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = (part: number, total: number) => pct.format(total > 0 ? part / total : 0);

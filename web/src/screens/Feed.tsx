import { useState, type ReactNode } from "react";
import { useApi } from "../lib/api.ts";
import { badgeUrl, formatDateTime, formatNumber, media, parseGameTitle, timeAgo, timeAgoIso } from "../lib/format.ts";
import type { AchievementOfTheWeek, GameSummary, NewSet, NewsItem } from "../lib/types.ts";
import { Empty, ErrorState, Loading } from "../components/States.tsx";
import { ChevronIcon } from "../components/Icons.tsx";
import { t, tn } from "../i18n/index.ts";

// Orden pedido: logro de la semana (siempre abierto) → nuevos sets → noticias. Sets y noticias
// se abren/cierran; cerradas no montan su contenido (no piden datos). Se recuerda en localStorage.
export function Feed() {
  return (
    <div className="screen stack-lg">
      <section aria-labelledby="aotw-title">
        <h2 id="aotw-title" className="section-title display">
          {t("feed.weekly")}
        </h2>
        <WeeklyAchievement />
      </section>
      <Collapsible id="sets" title={t("feed.newSets")}>
        <NewSets />
      </Collapsible>
      <Collapsible id="news" title={t("feed.news")}>
        <News />
      </Collapsible>
    </div>
  );
}

const COLLAPSED_KEY = "ra.feed.collapsed";

function readCollapsed(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function Collapsible({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(() => !readCollapsed().includes(id));

  const toggle = () => {
    const next = !open;
    setOpen(next);
    const rest = readCollapsed().filter((x) => x !== id);
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next ? rest : [...rest, id]));
  };

  return (
    <section className="collapsible" data-open={open}>
      <h2 className="section-title display">
        <button type="button" className="collapse-btn" aria-expanded={open} aria-controls={`feed-${id}`} onClick={toggle}>
          <span>{title}</span>
          <ChevronIcon className="chev" />
        </button>
      </h2>
      <div id={`feed-${id}`} hidden={!open}>
        {open && children}
      </div>
    </section>
  );
}

const SETS_PAGE = 10;

function NewSets() {
  const { data, error, loading, reload } = useApi<NewSet[]>("/feed/new-sets?count=50");
  const [shown, setShown] = useState(SETS_PAGE);
  // Un set abierto a la vez (como el acordeón de Juegos).
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading rows={4} label={t("feed.loadingSets")} />
      ) : data && data.length === 0 ? (
        <Empty>{t("feed.noSets")}</Empty>
      ) : data ? (
        <>
          <ul className="card set-list">
            {data.slice(0, shown).map((s) => {
              const title = parseGameTitle(s.gameTitle);
              const open = openId === s.gameId;
              return (
                <li key={s.gameId} className="set-item" data-open={open}>
                  <button
                    type="button"
                    className="set-row"
                    aria-expanded={open}
                    aria-controls={`set-${s.gameId}`}
                    onClick={() => setOpenId(open ? null : s.gameId)}
                  >
                    <img className="set-icon" src={media(s.gameIcon)} alt="" width={48} height={48} loading="lazy" />
                    <span className="set-text">
                      <span className="set-title">
                        {title.title}
                        {title.tags.map((tag) => (
                          <span key={tag} className="tag">
                            {tag}
                          </span>
                        ))}
                        {s.isRevision && <span className="tag tag-blue">{t("feed.revision")}</span>}
                      </span>
                      {title.subset && <span className="set-sub">{title.subset}</span>}
                      <span className="set-meta">
                        <span className="console">{s.consoleName}</span> · {t("feed.by", { author: s.author })} ·{" "}
                        <time title={formatDateTime(s.publishedAt)}>{timeAgo(s.publishedAt)}</time>
                      </span>
                    </span>
                    <ChevronIcon className="chev" />
                  </button>
                  {open && <SetDetail id={`set-${s.gameId}`} gameId={s.gameId} />}
                </li>
              );
            })}
          </ul>
          {shown < data.length && (
            <button type="button" className="btn btn-outline btn-block more-btn" onClick={() => setShown((n) => n + SETS_PAGE)}>
              {t("common.showMore")}
            </button>
          )}
        </>
      ) : null}
    </>
  );
}

/** Resumen del set al tocarlo (como la cabecera del juego en RA) + enlace a su página. */
function SetDetail({ id, gameId }: { id: string; gameId: number }) {
  const { data: g, error, loading, reload } = useApi<GameSummary>(`/games/${gameId}/summary`);

  return (
    <div id={id} className="set-detail">
      {error && !g ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !g ? (
        <Loading rows={1} label={t("feed.loadingSet")} />
      ) : g ? (
        <dl className="info set-stats">
          <div>
            <dt>{t("common.console")}</dt>
            <dd className="set-console">
              {g.consoleIcon && <img src={g.consoleIcon} alt="" width={20} height={20} loading="lazy" />}
              {g.consoleName}
            </dd>
          </div>
          <div>
            <dt>{t("common.achievements")}</dt>
            <dd>{formatNumber(g.achievements)}</dd>
          </div>
          <div>
            <dt>{t("common.points")}</dt>
            <dd>{formatNumber(g.points)}</dd>
          </div>
          <div>
            <dt>RetroPoints</dt>
            <dd>
              {formatNumber(g.retroPoints)}
              {g.points > 0 && <span className="subtle"> (×{(g.retroPoints / g.points).toFixed(2)} RetroRatio)</span>}
            </dd>
          </div>
        </dl>
      ) : null}
      <a
        className="btn btn-outline btn-block"
        href={`https://retroachievements.org/game/${gameId}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("feed.viewOnRA")}
      </a>
    </div>
  );
}

function WeeklyAchievement() {
  const { data: w, error, loading, reload } = useApi<AchievementOfTheWeek>("/feed/achievement-of-the-week");

  return (
    <>
      {error && !w ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !w ? (
        <Loading rows={1} label={t("feed.loadingWeekly")} />
      ) : w ? (
        <article className="card aotw">
          <div className="aotw-main">
            <img
              className="aotw-badge"
              src={badgeUrl(w.achievement.badgeName, !w.unlockedByYou)}
              alt=""
              width={88}
              height={88}
            />
            <div style={{ minWidth: 0 }}>
              <p className="aotw-title">{w.achievement.title}</p>
              <p className="aotw-desc">{w.achievement.description}</p>
              <p className="set-meta">
                {parseGameTitle(w.game.title).title} · <span className="console">{w.consoleName}</span>
              </p>
            </div>
            <span className="ach-points" aria-label={tn("common.points", w.achievement.points)}>
              {w.achievement.points}
            </span>
          </div>
          <div className="aotw-foot">
            <span className={w.unlockedByYou ? "aotw-yes" : "subtle"}>
              {w.unlockedByYou ? t("feed.haveIt") : t("feed.notYet")}
            </span>
            <span className="subtle">
              {t("feed.weeklyStats", {
                unlocks: formatNumber(w.unlocksCount),
                players: formatNumber(w.totalPlayers),
                since: timeAgoIso(w.startAt),
              })}
            </span>
          </div>
        </article>
      ) : null}
    </>
  );
}

function News() {
  const { data, error, loading, reload } = useApi<NewsItem[]>("/feed/news?count=10");

  return (
    <>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading rows={3} label={t("feed.loadingNews")} />
      ) : data && data.length === 0 ? (
        <Empty>{t("feed.noNews")}</Empty>
      ) : (
        <ul className="list">
          {data?.map((n) => (
            <li key={n.id}>
              <a className="card news" href={n.url} target="_blank" rel="noopener noreferrer">
                <p className="news-meta">{timeAgoIso(n.publishedAt)}</p>
                <p className="news-title">{n.title}</p>
                <p className="news-summary">{n.summary}</p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

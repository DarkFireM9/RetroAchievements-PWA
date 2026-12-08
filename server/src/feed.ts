// Datos del Feed: sets recién publicados, logro de la semana y noticias.
// Son datos públicos del sitio (no dependen del usuario).
import { getAchievementOfTheWeek, getClaims, getConsoleIds, getGameExtended, type buildAuthorization } from "@retroachievements/api";
import { HttpError } from "./errors.ts";

type Auth = ReturnType<typeof buildAuthorization>;

export type NewSet = {
  gameId: number;
  gameTitle: string;
  gameIcon: string;
  consoleName: string;
  author: string;
  publishedAt: string;
  isRevision: boolean;
};

/**
 * getClaims("completed") trae ~1000 claims (≈6 meses). Verificado: todos son
 * primarios y completos; setType 1 = revisión (enum ClaimSetType de api-js).
 */
export async function loadNewSets(auth: Auth): Promise<NewSet[]> {
  const claims = await getClaims(auth, { claimKind: "completed" });
  const seen = new Set<number>();
  return claims
    .filter((c) => c.claimType === 0 && c.status === 1)
    .sort((a, b) => b.doneTime.localeCompare(a.doneTime))
    .filter((c) => !seen.has(c.gameId) && seen.add(c.gameId))
    .slice(0, 50)
    .map((c) => ({
      gameId: c.gameId,
      gameTitle: c.gameTitle,
      gameIcon: c.gameIcon,
      consoleName: c.consoleName,
      author: c.user,
      publishedAt: c.doneTime,
      isRevision: c.setType === 1,
    }));
}

export type AchievementOfTheWeekLite = {
  achievement: { id: number; title: string; description: string; points: number; badgeName: string; author: string };
  game: { id: number; title: string };
  consoleName: string;
  startAt: string;
  totalPlayers: number;
  unlocksCount: number;
  unlocksHardcoreCount: number;
};

/** Quita la lista de desbloqueos (cientos de filas) y deja solo los totales. */
export async function loadAchievementOfTheWeek(auth: Auth): Promise<{ data: AchievementOfTheWeekLite; unlockedBy: Set<string> }> {
  const w = await getAchievementOfTheWeek(auth);
  const a = w.achievement;
  return {
    data: {
      achievement: { id: a.id, title: a.title, description: a.description, points: a.points, badgeName: a.badgeName, author: a.author },
      game: { id: w.game.id, title: w.game.title },
      consoleName: w.console.title,
      startAt: w.startAt,
      totalPlayers: w.totalPlayers,
      unlocksCount: w.unlocksCount,
      unlocksHardcoreCount: (w as { unlocksHardcoreCount?: number }).unlocksHardcoreCount ?? 0,
    },
    unlockedBy: new Set(w.unlocks.map((u) => u.user.toLowerCase())),
  };
}

export type NewsItem = { id: string; title: string; summary: string; url: string; publishedAt: string };

const RSS_URL = "https://retroachievements.org/rss-news";

/**
 * Noticias del RSS oficial del sitio (no están en la Web API). El RSS solo trae
 * título, enlace, resumen y fecha: sin imagen, autor ni categoría.
 */
export async function loadNews(): Promise<NewsItem[]> {
  const res = await fetch(RSS_URL, { headers: { "User-Agent": "ra-mobile-bff/0.1 (+rss reader)" } });
  if (!res.ok) throw new HttpError(502, "news_unavailable", `El RSS de noticias respondió ${res.status}.`);
  const xml = await res.text();
  return xml
    .split("<item>")
    .slice(1)
    .map((item) => {
      const tag = (name: string) => {
        const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? "";
        return m.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1").trim();
      };
      const date = new Date(tag("pubDate"));
      return {
        id: tag("guid") || tag("link"),
        title: decodeEntities(tag("title")),
        summary: decodeEntities(stripTags(tag("description"))),
        url: safeUrl(tag("link")),
        publishedAt: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
      };
    })
    .filter((n) => n.title);
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Solo enlaces https al sitio de RA (el front los abre tal cual). */
function safeUrl(u: string): string {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && url.hostname.endsWith("retroachievements.org") ? url.href : "https://retroachievements.org/";
  } catch {
    return "https://retroachievements.org/";
  }
}

export type GameSummary = {
  gameId: number;
  title: string;
  icon: string;
  consoleName: string;
  consoleIcon: string | null;
  achievements: number;
  points: number;
  retroPoints: number;
};

/**
 * Resumen de un set como la cabecera de la página del juego en RA:
 * logros, puntos y RetroPoints (suma de trueRatio). RetroRatio = retroPoints / points.
 */
export async function loadGameSummary(
  auth: Auth,
  gameId: number,
  consoleIcons: () => Promise<Map<number, string>>,
): Promise<GameSummary> {
  const [g, icons] = await Promise.all([getGameExtended(auth, { gameId }), consoleIcons().catch(() => new Map<number, string>())]);
  if (!g?.id) throw new HttpError(404, "game_not_found", "Juego no encontrado.");
  const list = Object.values(g.achievements ?? {});
  return {
    gameId: g.id,
    title: g.title,
    icon: g.imageIcon,
    consoleName: g.consoleName,
    consoleIcon: icons.get(g.consoleId) ?? null,
    achievements: g.numAchievements ?? list.length,
    points: list.reduce((n, a) => n + (a.points ?? 0), 0),
    retroPoints: list.reduce((n, a) => n + (a.trueRatio ?? 0), 0),
  };
}

/** id de consola → URL de su ícono (https://static.retroachievements.org/...). */
export async function loadConsoleIcons(auth: Auth): Promise<Map<number, string>> {
  const systems = await getConsoleIds(auth);
  return new Map(systems.filter((s) => /^https:\/\//.test(s.iconUrl)).map((s) => [s.id, s.iconUrl]));
}

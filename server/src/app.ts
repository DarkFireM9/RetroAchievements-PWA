import {
  buildAuthorization,
  getGameInfoAndUserProgress,
  getUserProfile,
  getUserRecentAchievements,
  getUserRecentlyPlayedGames,
  getUserSummary,
} from "@retroachievements/api";
import { TtlCache } from "./cache.ts";
import { HttpError, fromUpstream } from "./errors.ts";
import { loadAchievementOfTheWeek, loadConsoleIcons, loadGameSummary, loadNewSets, loadNews } from "./feed.ts";
import { loadUserStats } from "./stats.ts";

type Auth = ReturnType<typeof buildAuthorization>;

// process.env existe en Node y en Workers con nodejs_compat (ver wrangler.toml).
const TTL_SECONDS = Number(globalThis.process?.env?.CACHE_TTL_SECONDS ?? 180);
const UPSTREAM_TIMEOUT_MS = 15_000;
// Feed (sets nuevos, logro semanal, noticias): cambia poco y getClaims pesa ~1000 filas.
const FEED_TTL_MS = 10 * 60 * 1000;
// Lista de consolas (íconos): casi nunca cambia.
const CONSOLES_TTL_MS = 24 * 60 * 60 * 1000;
// En Workers no se comparte una promesa *en curso* entre requests: el runtime ata cada
// llamada de red al request que la inició (si ese request termina, la cancela). Valores ya
// resueltos sí se comparten. Ver cache.ts.
const IN_WORKERS = globalThis.navigator?.userAgent === "Cloudflare-Workers";
const cache = new TtlCache(TTL_SECONDS * 1000, { shareInFlight: !IN_WORKERS });

// Usernames de RA: letras/números (también aceptan ULID). Validación laxa a propósito.
const USERNAME_RE = /^[A-Za-z0-9_.-]{1,64}$/;

/**
 * Las credenciales llegan por header en cada request. Nunca se loguean ni se
 * guardan; solo un hash corto se usa para aislar la caché por credencial.
 */
async function readAuth(req: Request): Promise<{ auth: Auth; scope: string }> {
  const username = req.headers.get("x-ra-username")?.trim();
  const webApiKey = req.headers.get("x-ra-api-key")?.trim();
  if (!username || !webApiKey) {
    throw new HttpError(401, "missing_credentials", "Faltan los headers X-RA-Username y X-RA-Api-Key.");
  }
  if (!USERNAME_RE.test(username) || webApiKey.length > 128 || /\s/.test(webApiKey)) {
    throw new HttpError(400, "invalid_credentials_format", "Formato de usuario o API key inválido.");
  }
  return { auth: buildAuthorization({ username, webApiKey }), scope: await sha256Hex(`${username}\n${webApiKey}`, 16) };
}

// Web Crypto: disponible igual en Node, Workers y Vercel.
async function sha256Hex(text: string, chars: number): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, chars);
}

function intParam(url: URL, name: string, def: number, min: number, max: number): number {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, "invalid_param", `"${name}" debe ser un entero entre ${min} y ${max}.`);
  }
  return n;
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new HttpError(504, "upstream_timeout", "RetroAchievements tardó demasiado.")), UPSTREAM_TIMEOUT_MS);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Llama a RA a través de la caché; convierte errores de api-js a HttpError. */
async function cached<T>(scope: string, key: string, load: () => Promise<T>, ttlMs?: number): Promise<{ data: T; hit: boolean }> {
  const { value, hit } = cache.getOrLoad(`${scope}|${key}`, () => withTimeout(load()), ttlMs);
  try {
    return { data: await value, hit };
  } catch (err) {
    throw fromUpstream(err);
  }
}

type Handler = (ctx: { auth: Auth; scope: string; url: URL; params: string[] }) => Promise<{ data: unknown; hit: boolean }>;

const routes: Array<[RegExp, Handler]> = [
  // Perfil + resumen en una sola respuesta (2 llamadas en paralelo a RA).
  [
    /^\/api\/users\/([^/]+)\/profile$/,
    async ({ auth, scope, params: [username] }) => {
      const [profile, summary, stats] = await Promise.all([
        cached(scope, `profile:${username}`, () => getUserProfile(auth, { username })),
        cached(scope, `summary:${username}`, () =>
          // recentGamesCount: 1 hace que RA incluya `lastGame` (con 0 no lo trae; verificado).
          getUserSummary(auth, { username, recentGamesCount: 1, recentAchievementsCount: 0 }),
        ),
        cached(scope, `stats:${username}`, () => loadUserStats(auth, username)),
      ]);
      return {
        data: { profile: profile.data, summary: summary.data, stats: stats.data },
        hit: profile.hit && summary.hit && stats.hit,
      };
    },
  ],
  [
    /^\/api\/users\/([^/]+)\/recent-games$/,
    ({ auth, scope, url, params: [username] }) => {
      const count = intParam(url, "count", 10, 1, 50);
      const offset = intParam(url, "offset", 0, 0, 10_000);
      return cached(scope, `recent-games:${username}:${count}:${offset}`, () =>
        getUserRecentlyPlayedGames(auth, { username, count, offset }),
      );
    },
  ],
  [
    /^\/api\/users\/([^/]+)\/recent-achievements$/,
    ({ auth, scope, url, params: [username] }) => {
      // RA usa 60 min por defecto y no pone tope (verificado: 20 años devuelve todo).
      // Default 30 días; tope propio de 365 días para acotar el tamaño de respuesta.
      const minutes = intParam(url, "minutes", 30 * 24 * 60, 1, 365 * 24 * 60);
      return cached(scope, `recent-achievements:${username}:${minutes}`, () =>
        getUserRecentAchievements(auth, { username, recentMinutes: minutes }),
      );
    },
  ],
  [
    /^\/api\/users\/([^/]+)\/games\/(\d{1,10})$/,
    ({ auth, scope, params: [username, gameId] }) =>
      cached(scope, `game:${username}:${gameId}`, () =>
        getGameInfoAndUserProgress(auth, { username, gameId: Number(gameId), shouldIncludeHighestAwardMetadata: true }),
      ),
  ],

  // ── Feed: datos públicos del sitio, caché compartida entre usuarios (scope "global") ──
  [
    /^\/api\/feed\/new-sets$/,
    async ({ auth, url }) => {
      const count = intParam(url, "count", 20, 1, 50);
      const { data, hit } = await cached("global", "new-sets", () => loadNewSets(auth), FEED_TTL_MS);
      return { data: data.slice(0, count), hit };
    },
  ],
  [
    /^\/api\/feed\/achievement-of-the-week$/,
    async ({ auth }) => {
      const { data, hit } = await cached("global", "aotw", () => loadAchievementOfTheWeek(auth), FEED_TTL_MS);
      return { data: { ...data.data, unlockedByYou: data.unlockedBy.has(auth.username.toLowerCase()) }, hit };
    },
  ],
  // Resumen de un juego (logros, puntos, RetroPoints): igual para todos → caché global.
  [
    /^\/api\/games\/(\d{1,10})\/summary$/,
    ({ auth, params: [gameId] }) =>
      cached(
        "global",
        `game-summary:${gameId}`,
        () =>
          loadGameSummary(auth, Number(gameId), async () =>
            (await cached("global", "console-icons", () => loadConsoleIcons(auth), CONSOLES_TTL_MS)).data,
          ),
        FEED_TTL_MS,
      ),
  ],
];

// Rutas que no usan la Web API de RA: no piden credenciales.
const publicRoutes: Array<[RegExp, (url: URL) => Promise<{ data: unknown; hit: boolean }>]> = [
  [
    /^\/api\/feed\/news$/,
    async (url) => {
      const count = intParam(url, "count", 10, 1, 20);
      const { data, hit } = await cached("global", "news", loadNews, FEED_TTL_MS);
      return { data: data.slice(0, count), hit };
    },
  ],
];

/**
 * Atiende /api/* con la API web estándar (Request → Response): la usan igual el
 * adaptador de Node (index.ts: dev local y Render) y el Worker de Cloudflare (worker.ts).
 */
export async function handleApi(req: Request): Promise<Response> {
  const started = performance.now();
  const url = new URL(req.url);
  let status = 200;
  let cacheTag = "-";

  try {
    if (url.pathname === "/api/health") {
      return json(200,{ ok: true, cacheEntries: cache.size, cacheTtlSeconds: TTL_SECONDS });
    }
    if (req.method !== "GET") throw new HttpError(405, "method_not_allowed", "Solo GET.");

    const pub = publicRoutes.find(([re]) => re.test(url.pathname));
    if (pub) {
      const { data, hit } = await pub[1](url);
      cacheTag = hit ? "HIT" : "MISS";
      return json(200, data, cacheTag);
    }

    const match = routes
      .map(([re, h]) => [re.exec(url.pathname), h] as const)
      .find(([m]) => m !== null);
    if (!match) throw new HttpError(404, "route_not_found", "Ruta no encontrada.");

    const [m, handler] = match;
    const params = m!.slice(1).map(decodeURIComponent);
    if (url.pathname.startsWith("/api/users/") && !USERNAME_RE.test(params[0])) {
      throw new HttpError(400, "invalid_username", "Nombre de usuario inválido.");
    }

    const { auth, scope } = await readAuth(req);
    const { data, hit } = await handler({ auth, scope, url, params });
    cacheTag = hit ? "HIT" : "MISS";
    return json(200, data, cacheTag);
  } catch (err) {
    const e =
      err instanceof HttpError ? err
      : err instanceof URIError ? new HttpError(400, "invalid_path", "Ruta mal codificada.")
      : fromUpstream(err);
    status = e.status;
    return json(e.status, { error: { code: e.code, message: e.message } });
  } finally {
    // Solo método, ruta, status y tiempo. Nunca headers ni query (podrían traer credenciales).
    const ms = Math.round(performance.now() - started);
    console.log(`${req.method} ${url.pathname} ${status} ${cacheTag} ${ms}ms`);
  }
}

function json(status: number, body: unknown, cacheTag?: string): Response {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  if (cacheTag) headers.set("X-Cache", cacheTag);
  return new Response(JSON.stringify(body), { status, headers });
}

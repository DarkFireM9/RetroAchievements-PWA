// Prueba rápida de todos los endpoints contra un BFF corriendo.
// Uso: npm run smoke  (lee RA_USERNAME y RA_WEB_API_KEY de ../.env)
// Imprime solo status, tiempos, X-Cache y un resumen: nunca la key.

export {};

const BASE = process.env.BFF_URL ?? "http://127.0.0.1:8787";
const username = process.env.RA_USERNAME;
const apiKey = process.env.RA_WEB_API_KEY;
if (!username || !apiKey) {
  console.error("Faltan RA_USERNAME / RA_WEB_API_KEY en .env (ver .env.example)");
  process.exit(1);
}

const headers = { "X-RA-Username": username, "X-RA-Api-Key": apiKey };
const u = encodeURIComponent(username);

async function call(path: string, auth = true): Promise<unknown> {
  const t0 = performance.now();
  const res = await fetch(BASE + path, { headers: auth ? headers : {} });
  const body: unknown = await res.json();
  const ms = Math.round(performance.now() - t0);
  console.log(`${res.status} ${res.headers.get("x-cache") ?? "-"} ${ms}ms  ${path}`);
  return body;
}

const keys = (o: unknown) => (o && typeof o === "object" ? Object.keys(o).slice(0, 12).join(", ") : String(o));

const profile = (await call(`/api/users/${u}/profile`)) as { profile?: unknown; summary?: unknown };
console.log("  profile keys:", keys(profile.profile));
console.log("  summary keys:", keys(profile.summary));
await call(`/api/users/${u}/profile`); // debería ser HIT

const games = (await call(`/api/users/${u}/recent-games?count=5`)) as Array<{ gameId: number; title: string }>;
console.log(`  ${Array.isArray(games) ? games.length : "?"} juegos:`, Array.isArray(games) ? games.map((g) => `${g.gameId} ${g.title}`).join(" | ") : keys(games));

const achs = await call(`/api/users/${u}/recent-achievements`);
console.log(`  ${Array.isArray(achs) ? achs.length : "?"} logros recientes (7 días)`, Array.isArray(achs) && achs[0] ? keys(achs[0]) : "");

const gameId = Array.isArray(games) && games[0] ? games[0].gameId : 1;
const game = (await call(`/api/users/${u}/games/${gameId}`)) as { title?: string; achievements?: Record<string, unknown> };
console.log(`  juego ${gameId}: ${game.title} — ${game.achievements ? Object.keys(game.achievements).length : "?"} logros`);
const firstAch = game.achievements ? Object.values(game.achievements)[0] : undefined;
console.log("  logro[0] keys:", keys(firstAch));

console.log("\nCasos de error:");
await call(`/api/users/${u}/profile`, false); // 401 missing_credentials
await call(`/api/users/${u}/recent-games?count=999`); // 400 invalid_param
await call(`/api/nope`); // 404

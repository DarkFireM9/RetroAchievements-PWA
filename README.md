# RetroAchievements Mobile

PWA mobile-first para ver tu perfil, juegos y logros de RetroAchievements.

```
server/   BFF sin framework (Request → Response) que usa @retroachievements/api; corre en Node ≥24
          (TS ejecutado directo) o como Cloudflare Worker
web/      Vite + React + TS (en dev, /api se redirige al BFF por proxy)
spike/    Script de la Fase 0 (getUserProfile desde .env)
```

## Desarrollo

```sh
npm install
npm run dev          # BFF en :8787 + Vite en :5173
npm run typecheck
npm run smoke        # requiere .env (ver .env.example) y el BFF corriendo
npm start            # build del front + BFF sirviendo web/dist en :8787 (modo producción)
npm run icons        # regenera los PNG de la PWA (web/scripts/gen-icons.mjs)
npm run cf:dev       # build + Worker de Cloudflare local (wrangler dev)
npm run cf:deploy    # build + deploy a Cloudflare (requiere npx wrangler login)
```

`BFF_URL` cambia el destino del proxy de Vite (por defecto `http://127.0.0.1:8787`).

## Frontend

- 3 pestañas con barra inferior:
  - **Feed**: logro de la semana (te dice si ya lo tienes), nuevos sets (con etiquetas
    Hack/Subset/Revisión sacadas del título) y noticias del sitio. El logro semanal va siempre abierto; sets y noticias se
    abren/cierran (cerradas no piden datos), y el estado se recuerda en `localStorage` (`ra.feed.collapsed`).
  - **Juegos**: últimos 5 (cada uno se despliega con sus logros) y tus logros recientes
    (30 días / 1 año). Ambos en cuadrícula de badges; el detalle se abre bajo la fila tocada.
  - **Perfil**: foto, puntos, rango, última actividad, miembro desde, último juego con su
    estado, y estadísticas (logros hardcore/casual, RetroRatio, juegos empezados/terminados/masterizados).
- La pestaña activa vive en el hash (`#feed`, `#games`, `#profile`).
- Credenciales en `localStorage` (clave `ra.credentials`); un 401 del BFF cierra sesión, y
  cerrar sesión en una pestaña la cierra en las demás.
- Paleta: azul `#2c97fa` + ámbar `#cc9900` (los de RetroAchievements). Fuente de títulos:
  Bebas Neue (OFL, empaquetada; sin Google Fonts).
- Nombre: "RetroAchievements Mobile" (`web/src/config.ts`, `<title>` en `web/index.html` y `name` del manifest).
  Bajo el ícono instalado se usa el nombre corto "RA Mobile" (`short_name` y `apple-mobile-web-app-title`),
  porque Android e iOS recortan los nombres largos.
- Idiomas: inglés, español y portugués (Brasil), según el idioma del dispositivo
  (`navigator.languages`, el primero que esté traducido; si ninguno, **inglés**). Fechas y números
  usan la región del dispositivo (p. ej. `es-MX`). Sin librerías: `web/src/i18n/` tiene un
  diccionario por idioma (`en.ts` define las claves; TypeScript avisa si a otro le falta una),
  `t("clave", { var })` y `tn("clave", n)` para plurales (`_one` / `_other`).
  - Agregar un idioma: copiar `en.ts` a `xx.ts`, traducir, tiparlo como `Messages` y sumarlo a `DICTS` en `i18n/index.ts`.
  - En desarrollo, `?lang=pt` fuerza un idioma sin cambiar el del sistema.
  - Los errores del BFF se muestran según su `code` (el `message` del BFF sigue en español y no se usa en la UI).
  - Lo que viene de RA (juegos, logros, noticias) llega en inglés y no se traduce.
- PWA: `manifest.webmanifest` + `sw.js` propio (sin plugins). El SW solo se registra en el build
  de producción; nunca cachea `/api/*`.

## API del BFF

Credenciales en **cada** request, por header: `X-RA-Username` y `X-RA-Api-Key`.
El BFF no las loguea ni las persiste; solo un hash corto se usa para aislar la caché por credencial.

| Método | Ruta | Llama a |
|---|---|---|
| GET | `/api/health` | — |
| GET | `/api/users/:username/profile` | `getUserProfile` + `getUserSummary` + `getUserCompletionProgress` (paginado) → `{ profile, summary, stats }` |
| GET | `/api/users/:username/recent-games?count=10&offset=0` | `getUserRecentlyPlayedGames` (count 1–50) |
| GET | `/api/users/:username/recent-achievements?minutes=43200` | `getUserRecentAchievements` (default 30 días, máx 365) |
| GET | `/api/users/:username/games/:gameId` | `getGameInfoAndUserProgress` |
| GET | `/api/games/:gameId/summary` | `getGameExtended` + `getConsoleIds` → consola, logros, puntos y RetroPoints (caché global) |
| GET | `/api/feed/new-sets?count=20` | `getClaims("completed")` → últimos sets publicados (máx 50, sin duplicados) |
| GET | `/api/feed/achievement-of-the-week` | `getAchievementOfTheWeek` sin la lista de desbloqueos + `unlockedByYou` |
| GET | `/api/feed/news?count=10` | RSS oficial `retroachievements.org/rss-news` (**no** pide credenciales) |

Las rutas `/api/feed/*` son datos públicos del sitio: caché compartida entre usuarios, 10 min.
El RSS de noticias solo trae título, enlace, resumen y fecha (sin imagen, autor ni categoría).

Errores: `{ "error": { "code", "message" } }` con 400 / 401 / 404 / 405 / 429 / 502 / 504.
Caché en memoria por `CACHE_TTL_SECONDS` (default 180 s); los errores no se cachean y las
requests simultáneas iguales comparten una sola llamada a RA. Header `X-Cache: HIT|MISS`.

## Deploy en Cloudflare Workers (recomendado)

Sin arranque en frío: el frontend (`web/dist`) lo sirve Cloudflare como assets estáticos y solo
`/api/*` llega al Worker (`server/src/worker.ts`). Config en `wrangler.toml`.

Opción A, desde el dashboard (se redespliega solo con cada push):
1. Cloudflare Dashboard → **Workers & Pages → Create → Import a repository** → elige el repo.
2. Build command: `npm run build` · Deploy command: `npx wrangler deploy` (el default).
3. Queda en `https://retroachievements-mobile.<tu-subdominio>.workers.dev`. Ábrela en el
   teléfono e instala la app.

Opción B, desde tu PC: `npx wrangler login` (una vez) y luego `npm run cf:deploy`.

- Probar local igual que en Cloudflare: `npm run cf:dev` (build + `wrangler dev` en :8787).
- `nodejs_compat` es necesario: `@retroachievements/api` lee `process.env` al cargar.
- Los logs del Worker (`[observability]`) están **apagados** a propósito: los registros de
  invocación de Cloudflare pueden incluir headers, y ahí viaja la API key. Las métricas del
  dashboard (requests, errores, CPU) funcionan igual.
- La caché en memoria es por instancia y dura poco; en Workers solo se comparten valores ya
  resueltos (no llamadas en curso), porque el runtime ata cada llamada al request que la inició.
- Plan free: 100k requests/día al Worker (los assets estáticos no cuentan) y un límite de CPU
  por request; esperar la respuesta de RA no cuenta como CPU.

## Un mismo código, tres plataformas

`server/src/app.ts` exporta `handleApi(Request): Promise<Response>` (API web estándar). Encima
hay adaptadores delgados:

| Plataforma | Entrada | Estáticos |
|---|---|---|
| Node (dev, `npm start`, Render) | `server/src/index.ts` (node:http → Request/Response) | `server/src/static.ts` |
| Cloudflare Workers | `server/src/worker.ts` | Cloudflare (`[assets]` + `web/public/_headers`) |
| Vercel (no configurado aún) | una función en `api/` que llame a `handleApi` | Vercel |

## Deploy en Render

`render.yaml` define un Web Service (plan free): el BFF sirve la API y el build del frontend
desde el mismo origen, con HTTPS (necesario para instalar la PWA en el teléfono).

1. Sube el repo a GitHub (privado está bien). `.env` está en `.gitignore`: no se sube.
2. Render Dashboard → **New → Blueprint** → elige el repo → **Apply**.
3. Abre la URL `https://<nombre>.onrender.com` en el teléfono e instala (Chrome: menú → Instalar
   app; Safari: Compartir → Añadir a inicio).

- Build: `npm ci --include=dev && npm run build` · Start: `node server/src/index.ts`.
- Variables: `NODE_VERSION=24`, `HOST=0.0.0.0` (`PORT` lo pone Render). No necesita credenciales:
  cada usuario manda las suyas desde su dispositivo, y el BFF no las guarda ni las registra.
- Plan free: se duerme tras ~15 min sin tráfico; la primera visita tarda ~1 min en despertar.
  La caché en memoria se pierde al dormir o redeployar.
- El BFF queda público: cualquiera puede usarlo con su propia key (no con la tuya).

## Problemas conocidos

**Windows bloquea el binario de rolldown** ("An Application Control policy has blocked this file",
`rolldown-binding.win32-x64-msvc.node`): Smart App Control puede bloquear el binario recién
descargado mientras verifica su reputación; en nuestro caso se resolvió solo minutos después.
Si persiste, instala el binding WASM oficial (más lento) **sin guardarlo** en package.json, porque
declara `cpu: wasm32` y rompería `npm install`:

```sh
npm install --no-save --force @rolldown/binding-wasm32-wasi@<versión de node_modules/rolldown>
```

## Datos de RA (verificado con una cuenta real)

- Imágenes en `https://media.retroachievements.org` + la ruta que devuelve RA (`/UserPic/…`,
  `/Images/…`). Badge de logro: `/Badge/{badgeName}.png`; versión gris: `/Badge/{badgeName}_lock.png`.
- Detalle de juego: un logro está desbloqueado si trae `dateEarned` (softcore) o
  `dateEarnedHardcore`; los bloqueados no traen esos campos.
- `getUserSummary` se pide con 1 juego reciente (con 0 no trae `lastGame`) y 0 logros recientes. `rank` puede ser `null`.
- Estadísticas (`server/src/stats.ts`): suma `getUserCompletionProgress` en páginas de 500 (máx 5000
  juegos; si hay más, `partial: true`). Casual = `numAwarded - numAwardedHardcore`; terminado = premio
  beaten/completed/mastered. RetroRatio = `totalTruePoints / totalPoints`. Coinciden con el sitio para la
  cuenta de prueba; el rango casual no existe en la API.
- `summary.lastActivity` viene vacío (legacy); "Última actividad" usa `richPresenceMsgDate`.
- api-js 2.10 no tipa `achievementsTotal` (juegos recientes) ni `richPresenceMsgDate`; ver
  `web/src/lib/types.ts`.
- Fechas sin zona: las de solo día se muestran tal cual (coincide con el sitio: "03 dic 2020");
  los tiempos relativos asumen UTC (**sin verificar**).

## Licencia

MIT, ver [LICENSE](LICENSE). Cubre solo este código: los datos, badges y la marca RetroAchievements
pertenecen a RetroAchievements y sus autores. Fuente Bebas Neue: SIL OFL 1.1.

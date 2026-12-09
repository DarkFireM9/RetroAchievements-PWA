// Adaptador de Node (dev local y Render): traduce req/res de node:http a Request/Response
// para handleApi, y sirve el build del frontend cuando existe.
import { createServer, type IncomingMessage } from "node:http";
import { handleApi } from "./app.ts";
import { hasStatic, serveStatic } from "./static.ts";

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "127.0.0.1";

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith("/api/") && hasStatic) {
    serveStatic(req, res, url.pathname);
    return;
  }
  try {
    // Solo hay rutas GET: el body nunca se lee.
    const response = await handleApi(new Request(url, { method: req.method, headers: toHeaders(req) }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    // handleApi ya convierte sus errores en JSON; esto es solo por si falla el adaptador.
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: { code: "internal", message: "Error interno." } }));
  }
}).listen(port, host, () => {
  console.log(`BFF escuchando en http://${host}:${port}`);
});

function toHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) headers.append(name, v);
  }
  return headers;
}

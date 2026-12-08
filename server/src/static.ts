// Sirve el build del frontend (web/dist) cuando existe: un solo proceso y un
// solo origen en producción. En dev no hace falta (Vite sirve el front).
import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

const DIST = resolve(process.env.WEB_DIST ?? join(import.meta.dirname, "../../web/dist"));
export const hasStatic = existsSync(join(DIST, "index.html"));

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

export function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string): number {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.end();
    return 405;
  }

  let file = resolve(DIST, "." + normalize(decodeURIComponent(pathname)));
  // Evita salir de DIST (path traversal).
  if (file !== DIST && !file.startsWith(DIST + sep)) {
    res.statusCode = 404;
    res.end();
    return 404;
  }
  const isFile = existsSync(file) && statSync(file).isFile();
  if (!isFile) {
    // Rutas de la SPA → index.html; archivos con extensión inexistentes → 404.
    if (extname(pathname)) {
      res.statusCode = 404;
      res.end();
      return 404;
    }
    file = join(DIST, "index.html");
  }

  const rel = file.slice(DIST.length).replaceAll(sep, "/");
  res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
  // Assets con hash: caché "para siempre". El resto (index, sw.js, manifest): revalidar siempre.
  res.setHeader("Cache-Control", rel.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "HEAD") {
    res.end();
    return 200;
  }
  createReadStream(file).pipe(res);
  return 200;
}

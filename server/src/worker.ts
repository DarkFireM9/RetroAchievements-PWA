// Entrada para Cloudflare Workers. wrangler.toml hace que solo /api/* llegue aquí;
// el frontend (web/dist) lo sirve Cloudflare directo como assets estáticos.
import { handleApi } from "./app.ts";

type Env = { ASSETS: { fetch(req: Request): Promise<Response> } };

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    return pathname.startsWith("/api/") ? handleApi(req) : env.ASSETS.fetch(req);
  },
};

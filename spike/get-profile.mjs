// Fase 0 — spike: llama getUserProfile con credenciales de .env
// Uso: node get-profile.mjs [usuarioAConsultar]
import "dotenv/config";
import { buildAuthorization, getUserProfile } from "@retroachievements/api";

const username = process.env.RA_USERNAME;
const webApiKey = process.env.RA_WEB_API_KEY;

if (!username || !webApiKey) {
  console.error("Faltan RA_USERNAME y/o RA_WEB_API_KEY en spike/.env (ver .env.example)");
  process.exit(1);
}

const authorization = buildAuthorization({ username, webApiKey });
const target = process.argv[2] ?? username;

const t0 = performance.now();
try {
  const profile = await getUserProfile(authorization, { username: target });
  const ms = Math.round(performance.now() - t0);
  console.log(`OK en ${ms} ms`);
  console.log(JSON.stringify(profile, null, 2));
} catch (err) {
  // Nunca imprimir la key: solo el mensaje de error
  console.error("Error:", err instanceof Error ? err.message : err);
  process.exit(1);
}

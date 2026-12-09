import { locale, t } from "../i18n/index.ts";

const MEDIA = "https://media.retroachievements.org";

/** RA devuelve rutas relativas (/UserPic/…, /Images/…, /Badge/…). */
export function media(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return path.startsWith("http") ? path : `${MEDIA}${path}`;
}

export function badgeUrl(badgeName: string, locked = false): string {
  return `${MEDIA}/Badge/${badgeName}${locked ? "_lock" : ""}.png`;
}

/**
 * RA manda fechas "YYYY-MM-DD HH:mm:ss" sin zona. Las tratamos como UTC
 * (confianza media: pendiente de comparar contra el sitio).
 */
export function parseRaDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s.includes("T") ? s : `${s.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
const STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

export function timeAgo(s: string | null | undefined): string {
  const d = parseRaDate(s);
  if (!d) return "—";
  const secs = Math.round((d.getTime() - Date.now()) / 1000);
  for (const [unit, size] of STEPS) {
    if (Math.abs(secs) >= size) return rtf.format(Math.round(secs / size), unit);
  }
  return t("time.justNow");
}

// Fechas sin hora (p. ej. "Miembro desde"): se muestran tal cual las da RA, sin
// convertir de zona, para coincidir con el sitio (verificado: 03 dic 2020).
const dateFmt = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

export function formatDate(s: string | null | undefined): string {
  const d = parseRaDate(s);
  return d ? dateFmt.format(d) : "—";
}

export function formatDateTime(s: string | null | undefined): string {
  const d = parseRaDate(s);
  return d ? dateTimeFmt.format(d) : "—";
}

const num = new Intl.NumberFormat(locale);
export const formatNumber = (n: number | null | undefined) => (n == null ? "—" : num.format(n));

/**
 * RA marca el tipo de juego en el título: "~Hack~ Nombre", "~Homebrew~ …",
 * "Nombre [Subset - Algo]". Lo separa en título limpio + etiquetas.
 */
export function parseGameTitle(raw: string): { title: string; tags: string[]; subset?: string } {
  const tags: string[] = [];
  let title = raw.trim();
  for (let m = /^~([^~]+)~\s*/.exec(title); m; m = /^~([^~]+)~\s*/.exec(title)) {
    tags.push(m[1]);
    title = title.slice(m[0].length);
  }
  let subset: string | undefined;
  const s = /\s*\[Subset - ([^\]]+)\]\s*$/.exec(title);
  if (s) {
    tags.push("Subset");
    subset = s[1];
    title = title.slice(0, s.index);
  }
  return { title, tags, subset };
}

/** Para fechas ISO con zona (RSS, logro semanal). */
export function timeAgoIso(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return timeAgo(d.toISOString().replace("T", " ").slice(0, 19));
}

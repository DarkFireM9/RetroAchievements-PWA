// Idioma de la app según el del dispositivo (navigator.languages), sin librerías.
// Se elige el primer idioma preferido que tengamos traducido; si ninguno, inglés.
// Para agregar un idioma: crear xx.ts tipado como Messages y sumarlo a DICTS.
import { en } from "./en.ts";
import { es } from "./es.ts";
import { pt } from "./pt.ts";

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;

const DICTS = { en, es, pt } satisfies Record<string, Messages>;
export type Lang = keyof typeof DICTS;
const FALLBACK: Lang = "en";

function preferred(): readonly string[] {
  const device = navigator.languages?.length ? navigator.languages : [navigator.language];
  // Solo en desarrollo: ?lang=pt fuerza un idioma para probar sin cambiar el del sistema.
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get("lang") : null;
  return forced ? [forced, ...device] : device;
}

/**
 * lang: diccionario a usar. locale: etiqueta completa del dispositivo (p. ej. "es-MX"),
 * para que fechas y números salgan con el formato de su región.
 */
export function detect(tags: readonly string[] = preferred()): { lang: Lang; locale: string } {
  for (const tag of tags) {
    if (!tag) continue;
    const base = tag.toLowerCase().split("-")[0];
    if (!Object.hasOwn(DICTS, base)) continue;
    let locale = base;
    try {
      locale = Intl.getCanonicalLocales(tag)[0] ?? base;
    } catch {
      /* etiqueta rara: nos quedamos con el idioma base */
    }
    return { lang: base as Lang, locale };
  }
  return { lang: FALLBACK, locale: FALLBACK };
}

export const { lang, locale } = detect();
document.documentElement.lang = locale;

const dict: Messages = DICTS[lang];
const plurals = new Intl.PluralRules(locale);
const nums = new Intl.NumberFormat(locale);

type Vars = Record<string, string | number>;

/** Texto traducido; {nombre} se reemplaza con vars.nombre. */
export function t(key: MessageKey, vars?: Vars): string {
  const s = dict[key] ?? en[key];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

type PluralBase = MessageKey extends infer K ? (K extends `${infer B}_other` ? B : never) : never;

/** Plural: usa base_one / base_other según n (y la regla del idioma). {n} sale formateado. */
export function tn(base: PluralBase, n: number, vars?: Vars): string {
  const exact = `${base}_${plurals.select(n)}`;
  const key = (Object.hasOwn(dict, exact) ? exact : `${base}_other`) as MessageKey;
  return t(key, { n: nums.format(n), ...vars });
}

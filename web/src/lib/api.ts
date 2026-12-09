import { useCallback, useEffect, useState } from "react";
import { loadCredentials, type Credentials } from "./auth.ts";
import { t, type MessageKey } from "../i18n/index.ts";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// El BFF manda { code, message } con message en español; la app muestra su propio texto según code.
const ERROR_TEXT: Record<string, MessageKey> = {
  network: "error.network",
  missing_credentials: "error.signInAgain",
  invalid_credentials: "error.invalidCredentials",
  invalid_credentials_format: "error.invalidCredentialsFormat",
  invalid_username: "error.invalidUsername",
  invalid_param: "error.request",
  invalid_request: "error.request",
  invalid_path: "error.request",
  route_not_found: "error.request",
  method_not_allowed: "error.request",
  not_found: "error.notFound",
  game_not_found: "error.gameNotFound",
  rate_limited: "error.rateLimited",
  upstream_timeout: "error.timeout",
  upstream_error: "error.upstream",
  upstream_unreachable: "error.upstream",
  news_unavailable: "error.newsUnavailable",
};

export const errorText = (code: string): string => t(Object.hasOwn(ERROR_TEXT, code) ? ERROR_TEXT[code] : "error.unknown");

/** Se dispara cuando el BFF dice que las credenciales no sirven: App cierra sesión. */
export const UNAUTHORIZED_EVENT = "ra:unauthorized";

export async function apiGet<T>(path: string, opts: { signal?: AbortSignal; credentials?: Credentials } = {}): Promise<T> {
  const creds = opts.credentials ?? loadCredentials();
  if (!creds) {
    // Sesión cerrada (p. ej. en otra pestaña): que App vuelva al login.
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(401, "missing_credentials", errorText("missing_credentials"));
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      signal: opts.signal,
      headers: { "X-RA-Username": creds.username, "X-RA-Api-Key": creds.apiKey },
    });
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    throw new ApiError(0, "network", errorText("network"));
  }

  const body = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const code = (body as { error?: { code?: string } } | null)?.error?.code ?? "unknown";
    const error = new ApiError(res.status, code, errorText(code));
    if (res.status === 401 && !opts.credentials) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw error;
  }
  return body as T;
}

// Caché por sesión: al cambiar de pestaña se muestra lo último al instante y
// solo se vuelve a pedir si pasó más de un minuto.
const STALE_MS = 60_000;
const memo = new Map<string, { data: unknown; at: number }>();

export function primeCache(path: string, data: unknown): void {
  memo.set(path, { data, at: Date.now() });
}

export function clearCache(): void {
  memo.clear();
}

type State<T> = { data?: T; error?: ApiError; loading: boolean };

export function useApi<T>(path: string | null): State<T> & { reload: () => void } {
  const [state, setState] = useState<State<T>>(() => {
    const hit = path ? memo.get(path) : undefined;
    return { data: hit?.data as T | undefined, loading: !hit };
  });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!path) return;
    const hit = memo.get(path);
    if (hit && Date.now() - hit.at < STALE_MS) {
      setState({ data: hit.data as T, loading: false });
      return;
    }
    const ctrl = new AbortController();
    setState({ data: hit?.data as T | undefined, loading: true });
    apiGet<T>(path, { signal: ctrl.signal })
      .then((data) => {
        primeCache(path, data);
        setState({ data, loading: false });
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const error = err instanceof ApiError ? err : new ApiError(0, "unknown", errorText("unknown"));
        setState((s) => ({ data: s.data, error, loading: false }));
      });
    return () => ctrl.abort();
  }, [path, nonce]);

  const reload = useCallback(() => {
    if (path) memo.delete(path);
    setNonce((n) => n + 1);
  }, [path]);

  return { ...state, reload };
}

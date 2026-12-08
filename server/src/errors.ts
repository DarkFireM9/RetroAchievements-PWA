export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * api-js lanza `Error("HTTP Error: Status 401 Unauthorized")` y descarta los
 * headers de la respuesta, así que el status se saca del mensaje.
 */
export function fromUpstream(err: unknown): HttpError {
  if (err instanceof HttpError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const status = Number(/Status (\d{3})/.exec(message)?.[1]);

  switch (status) {
    case 401:
    case 403:
      return new HttpError(401, "invalid_credentials", "Usuario o API key inválidos.");
    case 404:
      return new HttpError(404, "not_found", "No encontrado en RetroAchievements.");
    case 422:
      return new HttpError(400, "invalid_request", "RetroAchievements rechazó los parámetros.");
    case 429:
      return new HttpError(429, "rate_limited", "Demasiadas peticiones a RetroAchievements. Intenta en un momento.");
  }
  if (status >= 400 && status < 500) {
    return new HttpError(400, "invalid_request", `RetroAchievements respondió ${status}.`);
  }
  if (status >= 500) {
    return new HttpError(502, "upstream_error", `RetroAchievements respondió ${status}.`);
  }
  return new HttpError(502, "upstream_unreachable", "No se pudo contactar a RetroAchievements.");
}

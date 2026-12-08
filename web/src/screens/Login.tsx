import { useState, type FormEvent } from "react";
import { ApiError, apiGet, primeCache } from "../lib/api.ts";
import type { Credentials } from "../lib/auth.ts";
import type { ProfileResponse } from "../lib/types.ts";
import { EyeIcon, EyeOffIcon, LogoIcon } from "../components/Icons.tsx";

export function Login({ onLogin, notice }: { onLogin: (c: Credentials) => void; notice?: string }) {
  const [username, setUsername] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(notice);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const creds = { username: username.trim(), apiKey: apiKey.trim() };
    if (!creds.username || !creds.apiKey) {
      setError("Escribe tu usuario y tu API key.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      // Valida las credenciales pidiendo el perfil; de paso deja la pantalla de perfil precargada.
      const path = `/users/${encodeURIComponent(creds.username)}/profile`;
      const data = await apiGet<ProfileResponse>(path, { credentials: creds });
      primeCache(path, data);
      onLogin(creds);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? "Usuario o API key incorrectos."
          : err instanceof ApiError
            ? err.message
            : "Algo salió mal. Inténtalo otra vez.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <header className="login-hero">
        {/* Logo arriba, "RetroAchievements" debajo y "Mobile" como subtítulo. El espacio entre
            spans mantiene el nombre accesible como "RetroAchievements Mobile". */}
        <h1 className="login-brand display">
          <LogoIcon />
          <span className="login-name">RetroAchievements</span>{" "}
          <span className="login-sub">Mobile</span>
        </h1>
      </header>

      <section className="login-panel" aria-labelledby="login-tab">
        <div className="tabs">
          <h2 id="login-tab" className="tab display">
            Iniciar sesión
          </h2>
        </div>

        <form className="login-form" onSubmit={submit} noValidate>
          <div className="field">
            <input
              id="username"
              name="username"
              placeholder=" "
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={busy}
            />
            <label htmlFor="username">Usuario</label>
          </div>

          <div className="field">
            <input
              id="apikey"
              name="apikey"
              type={showKey ? "text" : "password"}
              placeholder=" "
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              disabled={busy}
            />
            <label htmlFor="apikey">Web API Key</label>
            <button
              type="button"
              className="field-toggle"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "Ocultar API key" : "Mostrar API key"}
              aria-pressed={showKey}
            >
              {showKey ? <EyeIcon /> : <EyeOffIcon />}
            </button>
          </div>

          <p className="login-help">
            La encuentras en{" "}
            <a href="https://retroachievements.org/settings" target="_blank" rel="noopener noreferrer">
              retroachievements.org/settings
            </a>
            . Se guarda solo en este dispositivo.
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </section>
    </main>
  );
}

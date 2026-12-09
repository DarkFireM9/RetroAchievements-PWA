import { useState, type FormEvent } from "react";
import { ApiError, apiGet, primeCache } from "../lib/api.ts";
import type { Credentials } from "../lib/auth.ts";
import type { ProfileResponse } from "../lib/types.ts";
import { EyeIcon, EyeOffIcon, LogoIcon } from "../components/Icons.tsx";
import { t } from "../i18n/index.ts";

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
      setError(t("login.missing"));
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
          ? t("login.wrong")
          : err instanceof ApiError
            ? err.message
            : t("error.unknown"),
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
            {t("login.title")}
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
            <label htmlFor="username">{t("login.username")}</label>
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
            <label htmlFor="apikey">{t("login.apiKey")}</label>
            <button
              type="button"
              className="field-toggle"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? t("login.hideKey") : t("login.showKey")}
              aria-pressed={showKey}
            >
              {showKey ? <EyeIcon /> : <EyeOffIcon />}
            </button>
          </div>

          <p className="login-help">
            {t("login.helpBefore")}{" "}
            <a href="https://retroachievements.org/settings" target="_blank" rel="noopener noreferrer">
              retroachievements.org/settings
            </a>
            {t("login.helpAfter")}
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t("login.submitting") : t("login.submit")}
          </button>
        </form>
      </section>
    </main>
  );
}

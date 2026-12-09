import { useCallback, useEffect, useState } from "react";
import { UNAUTHORIZED_EVENT, clearCache, useApi } from "./lib/api.ts";
import { clearCredentials, loadCredentials, saveCredentials, type Credentials } from "./lib/auth.ts";
import { media } from "./lib/format.ts";
import type { ProfileResponse } from "./lib/types.ts";
import { APP_VERSION } from "./config.ts";
import { t } from "./i18n/index.ts";
import { ListIcon, LogoIcon, StarIcon, UserIcon } from "./components/Icons.tsx";
import { Login } from "./screens/Login.tsx";
import { Feed } from "./screens/Feed.tsx";
import { Games } from "./screens/Games.tsx";
import { Profile } from "./screens/Profile.tsx";

const TABS = [
  { id: "feed", title: t("tab.feed"), Icon: StarIcon },
  { id: "games", title: t("tab.games"), Icon: ListIcon },
  { id: "profile", title: t("tab.profile"), Icon: UserIcon },
] as const;
type TabId = (typeof TABS)[number]["id"];

// La pestaña vive en el hash (#feed, #games, #profile): sobrevive recargas y el botón "atrás" funciona.
function readTab(): TabId {
  const h = location.hash.slice(1);
  return TABS.some((t) => t.id === h) ? (h as TabId) : "games";
}

export function App() {
  const [creds, setCreds] = useState<Credentials | null>(loadCredentials);
  const [notice, setNotice] = useState<string>();

  const logout = useCallback((message?: string) => {
    clearCredentials();
    clearCache();
    setNotice(message);
    setCreds(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout(t("app.sessionExpired"));
    // Login/logout hecho en otra pestaña: sincroniza esta.
    const onStorage = () => {
      const next = loadCredentials();
      if (!next) logout();
      else setCreds((cur) => (cur?.username === next.username && cur.apiKey === next.apiKey ? cur : next));
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
      window.removeEventListener("storage", onStorage);
    };
  }, [logout]);

  if (!creds) {
    return (
      <Login
        notice={notice}
        onLogin={(c) => {
          saveCredentials(c);
          setNotice(undefined);
          setCreds(c);
        }}
      />
    );
  }
  return <Shell username={creds.username} onLogout={() => logout()} />;
}

function Shell({ username, onLogout }: { username: string; onLogout: () => void }) {
  const [tab, setTab] = useState<TabId>(readTab);
  const { data: profile } = useApi<ProfileResponse>(`/users/${encodeURIComponent(username)}/profile`);

  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (id: TabId) => {
    if (id === tab) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    location.hash = id;
    window.scrollTo({ top: 0 });
  };

  const current = TABS.find((t) => t.id === tab)!;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <LogoIcon className="topbar-logo" />
          <h1 className="topbar-title display">{current.title}</h1>
          <span className="topbar-version">- v{APP_VERSION}</span>
          <button type="button" className="avatar-btn" onClick={() => go("profile")} aria-label={t("app.goToProfile")}>
            {profile ? <img src={media(profile.profile.userPic)} alt="" width={48} height={48} /> : <UserIcon />}
          </button>
        </div>
      </header>

      <main>
        {tab === "feed" && <Feed />}
        {tab === "games" && <Games username={username} />}
        {tab === "profile" && <Profile username={username} onLogout={onLogout} />}
      </main>

      <nav className="bottomnav" aria-label={t("app.sections")}>
        <div className="bottomnav-inner">
          {TABS.map(({ id, title, Icon }) => (
            <button
              key={id}
              type="button"
              className="nav-btn"
              aria-label={title}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

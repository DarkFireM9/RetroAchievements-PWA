// Credenciales del MVP: solo en este dispositivo (localStorage). Se envían por
// header al BFF en cada request; el BFF no las guarda.
export type Credentials = { username: string; apiKey: string };

const KEY = "ra.credentials";

export function loadCredentials(): Credentials | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<Credentials>;
    return c.username && c.apiKey ? { username: c.username, apiKey: c.apiKey } : null;
  } catch {
    return null;
  }
}

export function saveCredentials(c: Credentials): void {
  localStorage.setItem(KEY, JSON.stringify(c));
}

export function clearCredentials(): void {
  localStorage.removeItem(KEY);
}

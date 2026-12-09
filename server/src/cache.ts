// Caché en memoria con TTL. Con shareInFlight (Node), dos requests iguales simultáneas
// comparten una sola llamada a RetroAchievements (se guarda la *promesa*).
// Sin shareInFlight (Workers), solo se comparten valores ya resueltos.
// Los errores no se cachean.

type Entry = { expiresAt: number; pending: Promise<unknown>; done?: { value: unknown } };

export class TtlCache {
  private readonly store = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly shareInFlight: boolean;

  constructor(ttlMs: number, { maxEntries = 500, shareInFlight = true }: { maxEntries?: number; shareInFlight?: boolean } = {}) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.shareInFlight = shareInFlight;
  }

  /** Devuelve el valor cacheado o ejecuta `load`. `hit` indica si vino de caché. */
  getOrLoad<T>(key: string, load: () => Promise<T>, ttlMs = this.ttlMs): { value: Promise<T>; hit: boolean } {
    const now = Date.now();
    const entry = this.store.get(key);
    if (entry && entry.expiresAt > now) {
      // Promesa nueva por request: no se reusa la de otro request.
      if (entry.done) return { value: Promise.resolve(entry.done.value as T), hit: true };
      if (this.shareInFlight) return { value: entry.pending as Promise<T>, hit: true };
    }

    const value = load();
    const fresh: Entry = { expiresAt: now + ttlMs, pending: value };
    this.store.delete(key); // re-inserta al final (orden = antigüedad)
    this.store.set(key, fresh);
    value.then(
      (v) => {
        fresh.done = { value: v };
      },
      () => {
        if (this.store.get(key) === fresh) this.store.delete(key);
      },
    );
    this.evict(now);
    return { value, hit: false };
  }

  get size(): number {
    return this.store.size;
  }

  private evict(now: number): void {
    for (const [k, e] of this.store) {
      if (e.expiresAt <= now) this.store.delete(k);
    }
    // Map conserva orden de inserción: el primero es el más antiguo.
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }
}

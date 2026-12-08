// Caché en memoria con TTL. Guarda la *promesa*, así dos requests iguales
// simultáneas comparten una sola llamada a RetroAchievements.
// Los errores no se cachean.

type Entry = { expiresAt: number; value: Promise<unknown> };

export class TtlCache {
  private readonly store = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs: number, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  /** Devuelve el valor cacheado o ejecuta `load`. `hit` indica si vino de caché. */
  getOrLoad<T>(key: string, load: () => Promise<T>, ttlMs = this.ttlMs): { value: Promise<T>; hit: boolean } {
    const now = Date.now();
    const entry = this.store.get(key);
    if (entry && entry.expiresAt > now) {
      return { value: entry.value as Promise<T>, hit: true };
    }

    const value = load();
    this.store.delete(key); // re-inserta al final (orden = antigüedad)
    this.store.set(key, { expiresAt: now + ttlMs, value });
    value.catch(() => {
      if (this.store.get(key)?.value === value) this.store.delete(key);
    });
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

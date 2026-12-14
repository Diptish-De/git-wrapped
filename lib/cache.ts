/**
 * A tiny LRU with per-entry TTL. Lives in module scope, so it is per server instance:
 * good enough to stop one popular username from burning the GitHub rate limit.
 */
export class LRU<V> {
  private map = new Map<string, { value: V; expires: number }>();

  constructor(
    private max = 500,
    private now: () => number = Date.now,
  ) {}

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V, ttlMs: number) {
    this.map.delete(key);
    this.map.set(key, { value, expires: this.now() + ttlMs });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  get size() {
    return this.map.size;
  }
}

export const HOUR = 60 * 60 * 1000;

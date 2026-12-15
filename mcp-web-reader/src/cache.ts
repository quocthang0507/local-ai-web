import { CACHE_MAX_ENTRIES } from "./config.js";

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
  createdAt: number;
};

const store = new Map<string, CacheEntry<unknown>>();

function pruneExpired(now = Date.now()): void {
  for (const [key, entry] of store.entries()) {
    if (now > entry.expiresAt) {
      store.delete(key);
    }
  }
}

export function getCache<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;

  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }

  // Refresh LRU order
  store.delete(key);
  store.set(key, entry);
  return entry.value as T;
}

export function setCache<T>(key: string, value: T, ttlMs: number): void {
  const now = Date.now();
  pruneExpired(now);

  if (store.has(key)) {
    store.delete(key);
  }

  store.set(key, {
    value,
    createdAt: now,
    expiresAt: now + ttlMs
  });

  while (store.size > CACHE_MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function hasCache(key: string): boolean {
  const entry = store.get(key);
  if (!entry) return false;

  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return false;
  }

  return true;
}

export function clearCache(): number {
  const count = store.size;
  store.clear();
  return count;
}

export function cacheSize(): number {
  pruneExpired();
  return store.size;
}

export function cacheKeys(): string[] {
  pruneExpired();
  return Array.from(store.keys());
}

export function cacheStats() {
  const now = Date.now();
  pruneExpired(now);

  return {
    size: store.size,
    maxEntries: CACHE_MAX_ENTRIES,
    entries: Array.from(store.entries()).map(([key, entry]) => ({
      key,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt,
      ttlRemainingMs: Math.max(0, entry.expiresAt - now)
    }))
  };
}
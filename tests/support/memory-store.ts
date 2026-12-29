import type { KeyValueStore } from "@/server/key-value-store";

/** An in-memory store with a clock the test controls. */
export function createMemoryStore(now: () => number = Date.now): KeyValueStore {
  const entries = new Map<string, { value: string; expiresAt: number }>();
  const read = (key: string) => {
    const entry = entries.get(key);
    return entry && entry.expiresAt > now() ? entry.value : null;
  };
  const write = (key: string, value: string, ttlSeconds: number) => {
    entries.set(key, { value, expiresAt: now() + ttlSeconds * 1000 });
    return true;
  };
  return {
    get: async (key) => read(key),
    set: async (key, value, ttl) => void write(key, value, ttl),
    setIfAbsent: async (key, value, ttl) => read(key) === null && write(key, value, ttl),
    setIfPresent: async (key, value, ttl) => read(key) !== null && write(key, value, ttl),
    take: async (key) => {
      const value = read(key);
      entries.delete(key);
      return value;
    },
    delete: async (key) => void entries.delete(key),
  };
}

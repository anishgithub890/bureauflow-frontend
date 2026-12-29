import "server-only";
import { createClient } from "redis";

/** What sessions need from their storage. Every entry expires. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  /** Writes only a new key; tells whether it did. */
  setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  /** Writes only an existing key; tells whether it did. */
  setIfPresent(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  /** Reads and deletes in one step. */
  take(key: string): Promise<string | null>;
  delete(key: string): Promise<void>;
}

export interface RedisStore extends KeyValueStore {
  close(): Promise<void>;
}

const CONNECT_TIMEOUT_MS = 1000;

export function createRedisStore(url: string): RedisStore {
  // Without the offline queue, requests fail at once while Redis is down instead of hanging.
  const client = createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: CONNECT_TIMEOUT_MS } });
  client.on("error", (error: Error) => console.error("session store:", error.message));
  let connecting: Promise<unknown> | undefined;

  // connect() keeps trying in the background until Redis answers, so requests wait only briefly for it.
  const connected = async () => {
    if (client.isReady) return client;
    connecting ??= client.connect();
    const timeout = AbortSignal.timeout(CONNECT_TIMEOUT_MS);
    const expired = new Promise<never>((_, reject) => {
      timeout.addEventListener("abort", () => reject(new Error("the session store does not answer")), { once: true });
    });
    await Promise.race([connecting, expired]);
    return client;
  };
  const write = async (key: string, value: string, ttlSeconds: number, condition?: "NX" | "XX") => {
    const redis = await connected();
    const reply = await redis.set(key, value, { expiration: { type: "EX", value: ttlSeconds }, condition });
    return reply === "OK";
  };

  return {
    get: async (key) => (await connected()).get(key),
    set: async (key, value, ttl) => void (await write(key, value, ttl)),
    setIfAbsent: (key, value, ttl) => write(key, value, ttl, "NX"),
    setIfPresent: (key, value, ttl) => write(key, value, ttl, "XX"),
    take: async (key) => (await connected()).getDel(key),
    delete: async (key) => void (await (await connected()).del(key)),
    close: async () => client.destroy(),
  };
}

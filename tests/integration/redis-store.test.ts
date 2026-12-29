import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { createRedisStore, type RedisStore } from "@/server/key-value-store";

// Needs the local session store: docker compose up --detach --wait
if (!process.env.SESSION_REDIS_URL && existsSync(".env")) loadEnvFile(".env");

let store: RedisStore;
const key = () => `test:${randomUUID()}`;

beforeAll(() => {
  const url = process.env.SESSION_REDIS_URL;
  if (!url) throw new Error("SESSION_REDIS_URL is missing; run pnpm setup:env");
  store = createRedisStore(url);
});
afterAll(() => store.close());

describe("Redis store", () => {
  test("writes, reads and deletes", async () => {
    const k = key();
    await store.set(k, "a", 5);
    expect(await store.get(k)).toBe("a");
    await store.delete(k);
    expect(await store.get(k)).toBeNull();
  });

  test("take returns a value once", async () => {
    const k = key();
    await store.set(k, "a", 5);
    expect([await store.take(k), await store.take(k)]).toEqual(["a", null]);
  });

  test("conditional writes respect what exists", async () => {
    const k = key();
    expect(await store.setIfPresent(k, "a", 5)).toBe(false);
    expect(await store.setIfAbsent(k, "b", 5)).toBe(true);
    expect(await store.setIfAbsent(k, "c", 5)).toBe(false);
    expect(await store.setIfPresent(k, "d", 5)).toBe(true);
    expect(await store.get(k)).toBe("d");
    await store.delete(k);
  });

  test("entries expire", async () => {
    const k = key();
    await store.set(k, "a", 1);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(await store.get(k)).toBeNull();
  });

  test("fails quickly while Redis is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const down = createRedisStore("redis://localhost:1");
    const started = Date.now();
    await expect(down.get("a")).rejects.toThrow();
    await expect(down.get("a")).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(3000);
    await down.close();
  });
});

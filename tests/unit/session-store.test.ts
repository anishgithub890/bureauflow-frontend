import { beforeEach, describe, expect, test } from "vitest";
import { createSessionStore, IDLE_SECONDS, MAX_SESSION_SECONDS } from "@/server/session-store";
import { createMemoryStore } from "../support/memory-store";

const tokens = { accessToken: "access-1", refreshToken: "refresh-1", accessExpiresAt: 300_000 };
let now = 0;
const clock = () => now;
const setup = () => {
  const store = createMemoryStore(clock);
  return { store, sessions: createSessionStore(store, clock) };
};

describe("session store", () => {
  beforeEach(() => {
    now = 0;
  });

  test("creates sessions with long, different IDs", async () => {
    const { sessions } = setup();
    const [a, b] = [await sessions.create(tokens), await sessions.create(tokens)];
    expect(a).toMatch(/^[\w-]{43}$/);
    expect(a).not.toBe(b);
    expect(await sessions.read(a)).toMatchObject(tokens);
  });

  test("never uses the session ID itself as the storage key", async () => {
    const { store, sessions } = setup();
    const id = await sessions.create(tokens);
    expect(await store.get(`session:${id}`)).toBeNull();
  });

  test("returns null for unknown or malformed IDs", async () => {
    const { sessions } = setup();
    expect(await sessions.read("x")).toBeNull();
    expect(await sessions.read("a".repeat(43))).toBeNull();
  });

  test("ends an idle session", async () => {
    const { sessions } = setup();
    const id = await sessions.create(tokens);
    now = IDLE_SECONDS * 1000 + 1;
    expect(await sessions.read(id)).toBeNull();
  });

  test("activity extends a session, but not past its maximum age", async () => {
    const { sessions } = setup();
    const id = await sessions.create(tokens);
    const step = (IDLE_SECONDS - 60) * 1000;
    while (now + step < MAX_SESSION_SECONDS * 1000) {
      now += step;
      expect(await sessions.replaceTokens(id, tokens)).toBe(true);
    }
    now = MAX_SESSION_SECONDS * 1000 + 1;
    expect(await sessions.read(id)).toBeNull();
  });

  test("a token refresh cannot bring back a deleted session", async () => {
    const { sessions } = setup();
    const id = await sessions.create(tokens);
    await sessions.delete(id);
    expect(await sessions.replaceTokens(id, tokens)).toBe(false);
    expect(await sessions.read(id)).toBeNull();
  });
});

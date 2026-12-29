import { beforeEach, describe, expect, test, vi } from "vitest";
import { createAuth } from "@/server/auth";
import { LoginServiceUnavailable, RefreshRejected, type OidcClient } from "@/server/oidc";
import { createSessionStore } from "@/server/session-store";
import { createMemoryStore } from "../support/memory-store";

let now = 0;
const clock = () => now;
const first = { accessToken: "access-1", refreshToken: "refresh-1", accessExpiresAt: 300_000 };
const second = { accessToken: "access-2", refreshToken: "refresh-2", accessExpiresAt: 600_000 };
const transaction = { state: "state", nonce: "nonce", codeVerifier: "verifier" };

function setup(overrides: Partial<OidcClient> = {}) {
  const oidc = {
    startLogin: vi.fn(async () => ({ url: "https://login.test/auth", transaction })),
    finishLogin: vi.fn(async () => first),
    refresh: vi.fn(async () => second),
    endSession: vi.fn(async () => undefined),
    ...overrides,
  } satisfies OidcClient;
  const store = createMemoryStore(clock);
  const sessions = createSessionStore(store, clock);
  const auth = createAuth({ oidc, sessions, store, now: clock, wait: async () => undefined });
  return { auth, oidc, sessions };
}

describe("auth", () => {
  beforeEach(() => {
    now = 0;
  });

  test("a login creates a session and returns to the requested page", async () => {
    const { auth, oidc } = setup();
    const { loginId, url } = await auth.beginLogin("/o/acme/projects");
    expect(url).toBe("https://login.test/auth");

    const callback = new URL("https://app.test/cb?code=c&state=state");
    const result = await auth.completeLogin(loginId, callback);
    expect(result?.returnTo).toBe("/o/acme/projects");
    expect(oidc.finishLogin).toHaveBeenCalledWith(callback, transaction);
    expect(await auth.getAccessToken(result?.sessionId)).toBe("access-1");
  });

  test("a login attempt works only once", async () => {
    const { auth } = setup();
    const { loginId } = await auth.beginLogin("/");
    const callback = new URL("https://app.test/cb");
    expect(await auth.completeLogin(loginId, callback)).not.toBeNull();
    expect(await auth.completeLogin(loginId, callback)).toBeNull();
  });

  test("a callback without a started login is refused", async () => {
    const { auth, oidc } = setup();
    expect(await auth.completeLogin(undefined, new URL("https://app.test/cb"))).toBeNull();
    expect(await auth.completeLogin("a".repeat(43), new URL("https://app.test/cb"))).toBeNull();
    expect(oidc.finishLogin).not.toHaveBeenCalled();
  });

  test("no session means no token", async () => {
    const { auth } = setup();
    expect(await auth.getAccessToken(undefined)).toBeNull();
    expect(await auth.getAccessToken("a".repeat(43))).toBeNull();
  });

  test("refreshes a token shortly before it expires", async () => {
    const { auth, oidc, sessions } = setup();
    const id = await sessions.create(first);
    now = 200_000;
    expect(await auth.getAccessToken(id)).toBe("access-1");
    now = 280_000;
    expect(await auth.getAccessToken(id)).toBe("access-2");
    expect(oidc.refresh).toHaveBeenCalledExactlyOnceWith("refresh-1");
  });

  test("simultaneous requests refresh once", async () => {
    const { auth, oidc, sessions } = setup();
    const id = await sessions.create(first);
    now = 290_000;
    const results = await Promise.all(Array.from({ length: 5 }, () => auth.getAccessToken(id)));
    expect(new Set(results)).toEqual(new Set(["access-2"]));
    expect(oidc.refresh).toHaveBeenCalledTimes(1);
  });

  test("a refused refresh ends the session", async () => {
    const { auth, sessions } = setup({ refresh: async () => Promise.reject(new RefreshRejected()) });
    const id = await sessions.create(first);
    now = 290_000;
    expect(await auth.getAccessToken(id)).toBeNull();
    expect(await sessions.read(id)).toBeNull();
  });

  test("an outage keeps the session and reports the problem", async () => {
    const { auth, sessions } = setup({ refresh: async () => Promise.reject(new LoginServiceUnavailable()) });
    const id = await sessions.create(first);
    now = 290_000;
    await expect(auth.getAccessToken(id)).rejects.toThrow(LoginServiceUnavailable);
    expect(await sessions.read(id)).not.toBeNull();
  });

  test("logging out during a refresh stays logged out", async () => {
    let id = "";
    const { auth, sessions } = setup({
      refresh: async () => {
        await sessions.delete(id);
        return second;
      },
    });
    id = await sessions.create(first);
    now = 290_000;
    expect(await auth.getAccessToken(id)).toBeNull();
  });

  test("logout removes the session and ends the Keycloak session", async () => {
    const { auth, oidc, sessions } = setup();
    const id = await sessions.create(first);
    expect(await auth.logout(id)).toBe("complete");
    expect(oidc.endSession).toHaveBeenCalledWith("refresh-1");
    expect(await sessions.read(id)).toBeNull();
  });

  test("logout still works here when Keycloak is down, and says so", async () => {
    const { auth, sessions } = setup({ endSession: async () => Promise.reject(new LoginServiceUnavailable()) });
    const id = await sessions.create(first);
    expect(await auth.logout(id)).toBe("local-only");
    expect(await sessions.read(id)).toBeNull();
  });

  test("logout without a session does nothing", async () => {
    const { auth, oidc } = setup();
    expect(await auth.logout(undefined)).toBe("complete");
    expect(oidc.endSession).not.toHaveBeenCalled();
  });
});

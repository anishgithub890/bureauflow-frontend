import "server-only";
import type { KeyValueStore } from "./key-value-store";
import { LoginServiceUnavailable, RefreshRejected, type LoginTransaction, type OidcClient } from "./oidc";
import { createSecretId, storageKey } from "./secret-id";
import type { SessionStore } from "./session-store";

export const LOGIN_SECONDS = 10 * 60;
const REFRESH_EARLY_MS = 30_000;
const LOCK_SECONDS = 15;
const WAIT_STEP_MS = 100;
const WAIT_STEPS = 100;

type PendingLogin = Readonly<{ transaction: LoginTransaction; returnTo: string }>;
export type LogoutResult = "complete" | "local-only";

type Dependencies = Readonly<{
  oidc: OidcClient;
  sessions: SessionStore;
  store: KeyValueStore;
  now?: () => number;
  wait?: (milliseconds: number) => Promise<void>;
}>;

const sleep = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export function createAuth({ oidc, sessions, store, now = Date.now, wait = sleep }: Dependencies) {
  const beginLogin = async (returnTo: string) => {
    const { url, transaction } = await oidc.startLogin();
    const loginId = createSecretId();
    const pending: PendingLogin = { transaction, returnTo };
    await store.set(storageKey("login", loginId)!, JSON.stringify(pending), LOGIN_SECONDS);
    return { loginId, url };
  };

  /** Returns null if this browser has no login in progress. */
  const completeLogin = async (loginId: string | undefined, callback: URL) => {
    const key = storageKey("login", loginId);
    const value = key && (await store.take(key));
    if (!value) return null;
    const { transaction, returnTo } = JSON.parse(value) as PendingLogin;
    const sessionId = await sessions.create(await oidc.finishLogin(callback, transaction));
    return { sessionId, returnTo };
  };

  const refresh = async (sessionId: string, refreshToken: string): Promise<string | null> => {
    try {
      const tokens = await oidc.refresh(refreshToken);
      return (await sessions.replaceTokens(sessionId, tokens)) ? tokens.accessToken : null;
    } catch (error) {
      if (!(error instanceof RefreshRejected)) throw error;
      await sessions.delete(sessionId);
      return null;
    }
  };

  /** A usable access token, refreshed if needed, or null if the user must log in. */
  const getAccessToken = async (sessionId: string | undefined): Promise<string | null> => {
    if (!sessionId) return null;
    const lock = `${storageKey("refresh-lock", sessionId)}`;
    for (let step = 0; step < WAIT_STEPS; step++) {
      const session = await sessions.read(sessionId);
      if (!session) return null;
      if (session.accessExpiresAt - REFRESH_EARLY_MS > now()) return session.accessToken;
      // One request refreshes; the others wait, because a refresh token may work only once.
      if (await store.setIfAbsent(lock, "1", LOCK_SECONDS)) {
        try {
          return await refresh(sessionId, session.refreshToken);
        } finally {
          await store.delete(lock);
        }
      }
      await wait(WAIT_STEP_MS);
    }
    throw new LoginServiceUnavailable("Waited too long for a token refresh");
  };

  /** Always ends the session here; "local-only" means Keycloak could not be told. */
  const logout = async (sessionId: string | undefined): Promise<LogoutResult> => {
    const session = await sessions.read(sessionId);
    if (!sessionId || !session) return "complete";
    await sessions.delete(sessionId);
    try {
      await oidc.endSession(session.refreshToken);
      return "complete";
    } catch (error) {
      console.error("logout at Keycloak failed:", error instanceof Error ? error.message : "unknown error");
      return "local-only";
    }
  };

  return { beginLogin, completeLogin, getAccessToken, logout };
}

export type Auth = ReturnType<typeof createAuth>;

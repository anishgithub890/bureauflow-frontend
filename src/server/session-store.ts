import "server-only";
import type { KeyValueStore } from "./key-value-store";
import { createSecretId, storageKey } from "./secret-id";

/** Both limits match Keycloak's defaults, so neither side outlives the other for long. */
export const IDLE_SECONDS = 30 * 60;
export const MAX_SESSION_SECONDS = 10 * 60 * 60;

export type Tokens = Readonly<{
  accessToken: string;
  refreshToken: string;
  /** Milliseconds since 1970 */
  accessExpiresAt: number;
}>;

export type Session = Tokens & Readonly<{ endsAt: number }>;

export interface SessionStore {
  create(tokens: Tokens): Promise<string>;
  read(id: string | undefined): Promise<Session | null>;
  /** Saves refreshed tokens and extends the session. False if it has ended meanwhile. */
  replaceTokens(id: string, tokens: Tokens): Promise<boolean>;
  delete(id: string): Promise<void>;
}

export function createSessionStore(store: KeyValueStore, now: () => number = Date.now): SessionStore {
  const keyOf = (id: string | undefined) => storageKey("session", id);
  const ttlOf = (session: Session) => Math.min(IDLE_SECONDS, Math.ceil((session.endsAt - now()) / 1000));

  const read = async (id: string | undefined): Promise<Session | null> => {
    const key = keyOf(id);
    const value = key && (await store.get(key));
    if (!value) return null;
    const session = JSON.parse(value) as Session;
    return session.endsAt > now() ? session : null;
  };

  return {
    read,
    create: async (tokens) => {
      const id = createSecretId();
      const session: Session = { ...tokens, endsAt: now() + MAX_SESSION_SECONDS * 1000 };
      await store.set(keyOf(id)!, JSON.stringify(session), ttlOf(session));
      return id;
    },
    replaceTokens: async (id, tokens) => {
      const current = await read(id);
      if (!current) return false;
      const session: Session = { ...tokens, endsAt: current.endsAt };
      return store.setIfPresent(keyOf(id)!, JSON.stringify(session), ttlOf(session));
    },
    delete: async (id) => {
      const key = keyOf(id);
      if (key) await store.delete(key);
    },
  };
}

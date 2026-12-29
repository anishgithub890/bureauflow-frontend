import "server-only";
import { createAuth, type Auth } from "./auth";
import { parseConfig, type Config } from "./config";
import { createRedisStore, type KeyValueStore } from "./key-value-store";
import { createOidcClient } from "./oidc";
import { createSessionStore } from "./session-store";

type Runtime = Readonly<{ config: Config; auth: Auth; store: KeyValueStore }>;

// Kept on globalThis so that hot reloading does not open a new Redis connection each time.
const shared = globalThis as typeof globalThis & { bureauflowServices?: Runtime };

function createRuntime(): Runtime {
  const config = parseConfig(process.env);
  const store = createRedisStore(config.redisUrl);
  const auth = createAuth({ oidc: createOidcClient(config), sessions: createSessionStore(store), store });
  return { config, auth, store };
}

/** The settings and services shared by all requests. */
export function getRuntime(): Runtime {
  return (shared.bureauflowServices ??= createRuntime());
}

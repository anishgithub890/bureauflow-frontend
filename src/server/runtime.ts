import "server-only";
import { createAuth, type Auth } from "./auth";
import { parseConfig, type Config } from "./config";
import { createRedisStore } from "./key-value-store";
import { createOidcClient } from "./oidc";
import { createSessionStore } from "./session-store";

type Runtime = Readonly<{ config: Config; auth: Auth }>;

// Kept on globalThis so that hot reloading does not open a new Redis connection each time.
const shared = globalThis as typeof globalThis & { bureauflowRuntime?: Runtime };

function createRuntime(): Runtime {
  const config = parseConfig(process.env);
  const store = createRedisStore(config.redisUrl);
  return { config, auth: createAuth({ oidc: createOidcClient(config), sessions: createSessionStore(store), store }) };
}

/** The settings and services shared by all requests. */
export function getRuntime(): Runtime {
  return (shared.bureauflowRuntime ??= createRuntime());
}

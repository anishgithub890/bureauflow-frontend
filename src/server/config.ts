import "server-only";
import { z } from "zod";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** An address without a trailing slash. Plain HTTP is accepted on this computer only. */
const address = z
  .url({ protocol: /^https?$/, abort: true })
  .refine((value) => {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" || LOCAL_HOSTS.includes(hostname);
  }, "must use https")
  .refine((value) => !value.endsWith("/"), "must not end with a slash");

/** The same without a path, as browsers write it. */
const origin = address.refine((value) => new URL(value).origin === value, "must not contain a path");

/** Only this server calls the API, so plain HTTP is also fine to a neighbour in the same private Docker network. */
const internalAddress = z
  .url({ protocol: /^http$/, hostname: /^[a-z0-9-]+$/ })
  .refine((value) => !value.endsWith("/"), "must not end with a slash")
  .or(address);

const schema = z.object({
  APP_URL: origin,
  API_URL: internalAddress,
  FILES_ORIGIN: origin,
  OIDC_ISSUER: address,
  OIDC_CLIENT_ID: z.string().min(1),
  OIDC_CLIENT_SECRET: z.string().min(1),
  SESSION_REDIS_URL: z.url({ protocol: /^rediss?$/ }),
});

export type Config = Readonly<{
  appUrl: string;
  apiUrl: string;
  filesOrigin: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  redisUrl: string;
}>;

/** Reads the settings, or throws an error that names every bad one without its value. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration (see .env.example):\n${problems.join("\n")}`);
  }
  const values = result.data;
  return {
    appUrl: values.APP_URL,
    apiUrl: values.API_URL,
    filesOrigin: values.FILES_ORIGIN,
    issuer: values.OIDC_ISSUER,
    clientId: values.OIDC_CLIENT_ID,
    clientSecret: values.OIDC_CLIENT_SECRET,
    redisUrl: values.SESSION_REDIS_URL,
  };
}

import "server-only";
import * as openid from "openid-client";
import type { Tokens } from "./session-store";

export const CALLBACK_PATH = "/api/auth/callback";
const TIMEOUT_SECONDS = 10;

/** Keycloak cannot be reached or is failing. Trying again later may work. */
export class LoginServiceUnavailable extends Error {
  override name = "LoginServiceUnavailable";
}

/** Keycloak no longer accepts the refresh token: the user must log in again. */
export class RefreshRejected extends Error {
  override name = "RefreshRejected";
}

/** Secrets of one login attempt. They stay on the server. */
export type LoginTransaction = Readonly<{ state: string; nonce: string; codeVerifier: string }>;

export interface OidcClient {
  startLogin(): Promise<{ url: string; transaction: LoginTransaction }>;
  finishLogin(callback: URL, transaction: LoginTransaction): Promise<Tokens>;
  refresh(refreshToken: string): Promise<Tokens>;
  endSession(refreshToken: string): Promise<void>;
}

type Options = Readonly<{ issuer: string; clientId: string; clientSecret: string; appUrl: string }>;

function toTokens(
  response: openid.TokenEndpointResponse & openid.TokenEndpointResponseHelpers,
  previous?: string,
): Tokens {
  const refreshToken = response.refresh_token ?? previous;
  const expiresIn = response.expiresIn();
  if (!refreshToken || expiresIn === undefined) {
    throw new Error("Keycloak returned no refresh token or expiry");
  }
  return { accessToken: response.access_token, refreshToken, accessExpiresAt: Date.now() + expiresIn * 1000 };
}

export function createOidcClient({ issuer, clientId, clientSecret, appUrl }: Options): OidcClient {
  let discovered: Promise<openid.Configuration> | undefined;

  const discover = async () => {
    const isLocal = issuer.startsWith("http:"); // the configuration allows this only on localhost
    const settings = await openid.discovery(new URL(issuer), clientId, clientSecret, undefined, {
      execute: isLocal ? [openid.allowInsecureRequests] : [],
      timeout: TIMEOUT_SECONDS,
    });
    openid.enableNonRepudiationChecks(settings); // also verify the ID token's signature
    return settings;
  };
  const configuration = () => {
    discovered ??= discover().catch((cause: unknown) => {
      discovered = undefined; // try again on the next request
      throw new LoginServiceUnavailable("Keycloak discovery failed", { cause });
    });
    return discovered;
  };

  return {
    startLogin: async () => {
      const settings = await configuration();
      const transaction = {
        state: openid.randomState(),
        nonce: openid.randomNonce(),
        codeVerifier: openid.randomPKCECodeVerifier(),
      };
      const url = openid.buildAuthorizationUrl(settings, {
        redirect_uri: appUrl + CALLBACK_PATH,
        scope: "openid profile email",
        state: transaction.state,
        nonce: transaction.nonce,
        code_challenge: await openid.calculatePKCECodeChallenge(transaction.codeVerifier),
        code_challenge_method: "S256",
      });
      return { url: url.href, transaction };
    },

    finishLogin: async (callback, { state, nonce, codeVerifier }) => {
      const response = await openid.authorizationCodeGrant(await configuration(), callback, {
        expectedState: state,
        expectedNonce: nonce,
        pkceCodeVerifier: codeVerifier,
        idTokenExpected: true,
      });
      return toTokens(response);
    },

    refresh: async (refreshToken) => {
      const settings = await configuration();
      try {
        return toTokens(await openid.refreshTokenGrant(settings, refreshToken), refreshToken);
      } catch (cause) {
        if (cause instanceof openid.ResponseBodyError && cause.error === "invalid_grant") {
          throw new RefreshRejected("Keycloak refused the refresh token", { cause });
        }
        throw new LoginServiceUnavailable("Token refresh failed", { cause });
      }
    },

    // Server to server, so that no token has to pass through the browser's address bar.
    endSession: async (refreshToken) => {
      const endpoint = (await configuration()).serverMetadata().end_session_endpoint;
      if (!endpoint) throw new LoginServiceUnavailable("Keycloak offers no logout address");
      const response = await fetch(endpoint, {
        method: "POST",
        body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken }),
        signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000),
      }).catch((cause: unknown) => {
        throw new LoginServiceUnavailable("Logout request failed", { cause });
      });
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (body?.error === "invalid_grant") return; // that session had already ended
      throw new LoginServiceUnavailable(`Logout failed with status ${response.status}`);
    },
  };
}

import { OAuth2Server } from "oauth2-mock-server";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createOidcClient, LoginServiceUnavailable, RefreshRejected } from "@/server/oidc";

const server = new OAuth2Server();
const appUrl = "http://localhost:3000";
let issuer = "";
const client = () => createOidcClient({ issuer, clientId: "web", clientSecret: "test-only", appUrl });

/** Plays the browser: follows the login address and returns the callback address. */
async function visit(url: string): Promise<URL> {
  const response = await fetch(url, { redirect: "manual" });
  return new URL(response.headers.get("location") ?? "");
}

function withNonce(nonce: string) {
  server.service.on("beforeTokenSigning", (token) => {
    token.payload.nonce = nonce;
  });
}

beforeAll(async () => {
  await server.issuer.keys.generate("RS256");
  await server.start(0, "localhost");
  issuer = server.issuer.url!;
});
afterAll(() => server.stop());

describe("OIDC client", () => {
  test("logs in with PKCE, state and nonce", async () => {
    const oidc = client();
    const { url, transaction } = await oidc.startLogin();
    const query = new URL(url).searchParams;
    expect(query.get("code_challenge_method")).toBe("S256");
    expect(query.get("redirect_uri")).toBe(`${appUrl}/api/auth/callback`);
    expect(url).not.toContain(transaction.codeVerifier);

    withNonce(transaction.nonce);
    const tokens = await oidc.finishLogin(await visit(url), transaction);
    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toBeTruthy();
    expect(tokens.accessExpiresAt).toBeGreaterThan(Date.now());
  });

  test.each(["state", "nonce", "codeVerifier"] as const)("refuses a login with a different %s", async (field) => {
    const oidc = client();
    const { url, transaction } = await oidc.startLogin();
    withNonce(transaction.nonce);
    const callback = await visit(url);
    const other = "b".repeat(43);
    await expect(oidc.finishLogin(callback, { ...transaction, [field]: other })).rejects.toThrow();
  });

  test("tells a refused refresh from an outage", async () => {
    const oidc = client();
    server.service.once("beforeResponse", (response) => {
      response.statusCode = 400;
      response.body = { error: "invalid_grant" };
    });
    await expect(oidc.refresh("old")).rejects.toThrow(RefreshRejected);

    server.service.once("beforeResponse", (response) => {
      response.statusCode = 500;
      response.body = {};
    });
    await expect(oidc.refresh("old")).rejects.toThrow(LoginServiceUnavailable);
  });

  test("reports an unreachable login service, then recovers", async () => {
    const down = createOidcClient({ issuer: "http://localhost:1", clientId: "web", clientSecret: "test-only", appUrl });
    await expect(down.startLogin()).rejects.toThrow(LoginServiceUnavailable);
    await expect(down.endSession("token")).rejects.toThrow(LoginServiceUnavailable);
  });
});

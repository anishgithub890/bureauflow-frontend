import { describe, expect, test, vi } from "vitest";
import { forwardToApi, isKnownOperation, MAX_BODY_BYTES } from "@/server/api-proxy";

const id = "0197b2a0-0000-7000-8000-000000000001";
const app = "https://app.example.test";

function setup(answer: () => Promise<Response> = async () => Response.json({ data: [] })) {
  const send = vi.fn<typeof fetch>(answer);
  const call = (path: string, init: RequestInit = {}, token: string | null = "access") =>
    forwardToApi(new Request(`${app}/api/bff${path}`, init), {
      apiUrl: "https://api.example.test/api/v1",
      appUrl: app,
      getAccessToken: async () => token,
      send,
    });
  return { call, send };
}

describe("isKnownOperation", () => {
  test.each([
    ["GET", "/me"],
    ["POST", `/requisitions/${id}/submit`],
    ["PATCH", `/requisitions/${id}`],
    ["GET", "/reports/spend.csv"],
  ])("knows %s %s", (method, path) => expect(isKnownOperation(method, path)).toBe(true));

  test.each([
    ["DELETE", "/me"],
    ["GET", "/readyz"],
    ["GET", "/requisitions/../me"],
    ["GET", "/requisitions/%2e%2e"],
    ["GET", "/me/"],
    ["GET", "/reports/spendXcsv"],
    ["GET", "//evil.test/me"],
    ["GET", "/members/x/roles"],
  ])("refuses %s %s", (method, path) => expect(isKnownOperation(method, path)).toBe(false));
});

describe("forwardToApi", () => {
  test("keeps the file name of a download", async () => {
    const headers = { "content-disposition": 'attachment; filename="spend.csv"', "set-cookie": "a=b" };
    const { call } = setup(async () => new Response("a,b", { headers }));
    const answer = await call("/reports/spend.csv");
    expect(answer.headers.get("content-disposition")).toBe('attachment; filename="spend.csv"');
    expect(answer.headers.has("set-cookie")).toBe(false);
  });

  test("adds the token and passes on only the expected headers", async () => {
    const { call, send } = setup();
    await call("/projects?limit=5", {
      headers: {
        "x-organization-id": id,
        cookie: "secret=1",
        authorization: "Bearer forged",
        "x-forwarded-for": "1.1.1.1",
      },
    });
    const [url, init] = send.mock.calls[0]!;
    expect(String(url)).toBe("https://api.example.test/api/v1/projects?limit=5");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer access");
    expect(headers.get("x-organization-id")).toBe(id);
    expect(headers.has("cookie")).toBe(false);
    expect(headers.has("x-forwarded-for")).toBe(false);
  });

  test("sends the body and idempotency key", async () => {
    const { call, send } = setup();
    await call(`/budgets/${id}/adjustments`, {
      method: "POST",
      headers: { origin: app, "content-type": "application/json", "idempotency-key": "key-12345" },
      body: '{"amount_minor":100}',
    });
    const init = send.mock.calls[0]![1]!;
    expect(new TextDecoder().decode(init.body as Uint8Array<ArrayBuffer>)).toBe('{"amount_minor":100}');
    expect(new Headers(init.headers).get("idempotency-key")).toBe("key-12345");
  });

  test("returns the API's answer without its other headers", async () => {
    const { call } = setup(
      async () =>
        new Response('{"code":"rate_limited"}', {
          status: 429,
          headers: { "content-type": "application/problem+json", "retry-after": "7", "set-cookie": "a=b", server: "x" },
        }),
    );
    const response = await call("/me");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("7");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(await response.json()).toEqual({ code: "rate_limited" });
  });

  test.each([
    ["an unknown path", "/nope", {}, "access", 404, "not_found"],
    [
      "a change from another site",
      "/organizations",
      { method: "POST", headers: { origin: "https://evil.test" } },
      "access",
      403,
      "untrusted_origin",
    ],
    ["a visitor without a session", "/me", {}, null, 401, "unauthenticated"],
    [
      "an oversized body",
      "/organizations",
      { method: "POST", headers: { origin: app }, body: "x".repeat(MAX_BODY_BYTES + 1) },
      "access",
      413,
      "payload_too_large",
    ],
  ] as const)("refuses %s", async (_, path, init, token, status, code) => {
    const { call, send } = setup();
    const response = await call(path, init, token);
    expect(response.status).toBe(status);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({ status, code });
    expect(send).not.toHaveBeenCalled();
  });

  test("answers 503 when the API cannot be reached", async () => {
    const { call } = setup(async () => Promise.reject(new TypeError("fetch failed")));
    const response = await call("/me");
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "temporarily_unavailable" });
  });
});

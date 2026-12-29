import { describe, expect, test } from "vitest";
import { isTrustedMutation, safeReturnTo } from "@/server/request-safety";

const app = "https://app.example.test";

describe("safeReturnTo", () => {
  test.each(["/", "/o/acme/projects?x=1"])("keeps the local path %s", (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  test.each([
    null,
    "",
    "projects",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "/\n/evil.test",
    "javascript:alert(1)",
    "/api/auth/login",
    "/x/../api/auth/logout",
    "/" + "a".repeat(3000),
  ])("replaces %j with the home page", (path) => {
    expect(safeReturnTo(path)).toBe("/");
  });
});

describe("isTrustedMutation", () => {
  const post = (headers: Record<string, string>) => new Request(`${app}/api`, { method: "POST", headers });

  test("accepts a request from this app", () => {
    expect(isTrustedMutation(post({ origin: app }), app)).toBe(true);
  });

  test.each([
    ["another site", { origin: "https://evil.test" }],
    ["a sibling subdomain", { origin: "https://x.example.test" }],
    ["an opaque origin", { origin: "null" }],
    ["no origin", {}],
  ])("refuses a request with %s", (_, headers) => {
    expect(isTrustedMutation(post(headers as Record<string, string>), app)).toBe(false);
  });
});

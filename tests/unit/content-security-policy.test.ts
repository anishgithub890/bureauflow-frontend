import { NextRequest } from "next/server";
import { describe, expect, test, vi } from "vitest";
import { proxy } from "@/proxy";
import { contentSecurityPolicy } from "@/server/content-security-policy";

describe("content security policy", () => {
  test("allows only scripts with this request's nonce", () => {
    const policy = contentSecurityPolicy({ nonce: "abc", isDevelopment: false });
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ nonce: "abc", isDevelopment: true })).toContain("'unsafe-eval'");
  });

  test("the browser may contact this site and the file storage only", () => {
    vi.stubEnv("FILES_ORIGIN", "https://files.example.test");
    const visit = () => proxy(new NextRequest("http://localhost:3000/login")).headers.get("content-security-policy");
    expect(visit()).toContain("connect-src 'self' https://files.example.test;");
    vi.stubEnv("FILES_ORIGIN", undefined);
    expect(visit()).toContain("connect-src 'self';");
    vi.unstubAllEnvs();
  });

  test("every page gets a new nonce", () => {
    const visit = () => proxy(new NextRequest("http://localhost:3000/login")).headers.get("content-security-policy");
    expect(visit()).toMatch(/'nonce-[^']{20,}'/);
    expect(visit()).not.toBe(visit());
  });

  test("the page address cannot be forged by the browser", () => {
    const request = new NextRequest("http://localhost:3000/o/acme/projects?x=1", {
      headers: { "x-page-path": "/evil" },
    });
    expect(proxy(request).headers.get("x-middleware-request-x-page-path")).toBe("/o/acme/projects?x=1");
  });
});

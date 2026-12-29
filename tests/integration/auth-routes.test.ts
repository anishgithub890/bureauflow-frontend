import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LoginServiceUnavailable } from "@/server/oidc";

const auth = { beginLogin: vi.fn(), completeLogin: vi.fn(), getAccessToken: vi.fn(), logout: vi.fn() };
const appUrl = "http://localhost:3000";
vi.mock("@/server/runtime", () => ({
  getRuntime: () => ({ auth, config: { appUrl, apiUrl: "http://localhost:8080/api/v1" } }),
}));

const login = await import("@/app/api/auth/login/route");
const callback = await import("@/app/api/auth/callback/route");
const logout = await import("@/app/api/auth/logout/route");
const bff = await import("@/app/api/bff/[...path]/route");

const cookieOf = (response: Response) => response.headers.getSetCookie().join("\n");

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("GET /api/auth/login", () => {
  test("goes to Keycloak and remembers the attempt in a safe cookie", async () => {
    auth.beginLogin.mockResolvedValue({ loginId: "login-id", url: "https://login.test/auth" });
    const response = await login.GET(new NextRequest(`${appUrl}/api/auth/login?returnTo=/o/acme/projects`));
    expect(response.headers.get("location")).toBe("https://login.test/auth");
    expect(auth.beginLogin).toHaveBeenCalledWith("/o/acme/projects");
    expect(cookieOf(response)).toMatch(/__Host-bf_login=login-id;.*Path=\/;.*Secure; HttpOnly; SameSite=lax/i);
  });

  test("never returns to another site", async () => {
    auth.beginLogin.mockResolvedValue({ loginId: "login-id", url: "https://login.test/auth" });
    await login.GET(new NextRequest(`${appUrl}/api/auth/login?returnTo=//evil.test`));
    expect(auth.beginLogin).toHaveBeenCalledWith("/");
  });

  test("explains when Keycloak is down", async () => {
    auth.beginLogin.mockRejectedValue(new LoginServiceUnavailable());
    const response = await login.GET(new NextRequest(`${appUrl}/api/auth/login`));
    expect(response.headers.get("location")).toBe(`${appUrl}/login?notice=unavailable`);
  });
});

describe("GET /api/auth/callback", () => {
  const request = () =>
    new NextRequest("http://internal:3000/api/auth/callback?code=c&state=s", {
      headers: { cookie: "__Host-bf_login=login-id" },
    });

  test("sets the session cookie and removes the login cookie", async () => {
    auth.completeLogin.mockResolvedValue({ sessionId: "session-id", returnTo: "/o/acme/projects" });
    const response = await callback.GET(request());
    expect(response.headers.get("location")).toBe(`${appUrl}/o/acme/projects`);
    expect(auth.completeLogin).toHaveBeenCalledWith("login-id", new URL(`${appUrl}/api/auth/callback?code=c&state=s`));
    expect(cookieOf(response)).toMatch(/__Host-bf_session=session-id;.*Secure; HttpOnly; SameSite=lax/i);
    expect(cookieOf(response)).toMatch(/__Host-bf_login=;/);
  });

  test("asks to start again when no login is in progress", async () => {
    auth.completeLogin.mockResolvedValue(null);
    const response = await callback.GET(request());
    expect(response.headers.get("location")).toBe(`${appUrl}/login?notice=login_expired`);
    expect(cookieOf(response)).not.toContain("bf_session");
  });

  test("a refused login creates no session", async () => {
    auth.completeLogin.mockRejectedValue(new Error("state mismatch"));
    const response = await callback.GET(request());
    expect(response.headers.get("location")).toBe(`${appUrl}/login?notice=login_failed`);
    expect(cookieOf(response)).not.toContain("bf_session");
  });
});

describe("POST /api/auth/logout", () => {
  const request = (origin: string) =>
    new NextRequest(`${appUrl}/api/auth/logout`, {
      method: "POST",
      headers: { origin, cookie: "__Host-bf_session=session-id" },
    });

  test("ends the session and removes the cookie", async () => {
    auth.logout.mockResolvedValue("complete");
    const response = await logout.POST(request(appUrl));
    expect(await response.json()).toEqual({ result: "complete" });
    expect(auth.logout).toHaveBeenCalledWith("session-id");
    expect(cookieOf(response)).toMatch(/__Host-bf_session=;/);
  });

  test("another site cannot log the user out", async () => {
    const response = await logout.POST(request("https://evil.test"));
    expect(response.status).toBe(403);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  test("reports a failure instead of pretending", async () => {
    auth.logout.mockRejectedValue(new Error("store down"));
    expect((await logout.POST(request(appUrl))).status).toBe(503);
  });
});

test("the API proxy uses the session cookie", async () => {
  auth.getAccessToken.mockResolvedValue(null);
  const response = await bff.GET(
    new NextRequest(`${appUrl}/api/bff/me`, { headers: { cookie: "__Host-bf_session=session-id" } }),
  );
  expect(response.status).toBe(401);
  expect(auth.getAccessToken).toHaveBeenCalledWith("session-id");
});

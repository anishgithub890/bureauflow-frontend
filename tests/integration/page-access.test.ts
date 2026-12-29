import { beforeEach, describe, expect, test, vi } from "vitest";

const getAccessToken = vi.fn<(id?: string) => Promise<string | null>>();
const send = vi.fn<(request: Request) => Promise<Response>>();

vi.mock("@/server/runtime", () => ({
  getRuntime: () => ({ auth: { getAccessToken }, config: { apiUrl: "http://localhost:8080/api/v1" } }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "session-id" }) }),
  headers: async () => new Headers({ "x-page-path": "/o/acme/projects?x=1" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
}));

const access = await import("@/server/page-access");
const acme = { id: "org-1", name: "Acme", slug: "acme" };
const me = { id: "1", email: "a@example.test", display_name: "Amira", organizations: [acme] };

let permissions: string[] = [];

beforeEach(() => {
  permissions = [];
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  getAccessToken.mockResolvedValue("access");
  send.mockImplementation(async ({ url }) => {
    if (url.endsWith("/me")) return Response.json({ data: me });
    if (!url.endsWith("/permissions")) return new Response(null, { status: 403 });
    return Response.json({ data: permissions.map((key) => ({ key, scope: "ORG" })) });
  });
});

describe("page access", () => {
  test("a visitor goes to the login page and comes back afterwards", async () => {
    getAccessToken.mockResolvedValue(null);
    await expect(access.requireMe()).rejects.toThrow("redirect /login?returnTo=%2Fo%2Facme%2Fprojects%3Fx%3D1");
    expect(await access.isLoggedIn()).toBe(false);
  });

  test("a session the API rejects goes to login with a notice, which prevents a redirect loop", async () => {
    send.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(access.requireMe()).rejects.toThrow("redirect /login?notice=session_ended&returnTo=");
  });

  test("an API failure is not mistaken for a logout", async () => {
    send.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(access.requireMe()).rejects.toThrow("GET /me answered 503");
  });

  test("only the user's own organizations exist for them", async () => {
    expect(await access.requireOrganization("acme")).toEqual(acme);
    await expect(access.requireOrganization("other")).rejects.toThrow("not found");
  });

  test("the menu and pages follow the permissions", async () => {
    expect(await access.loadVisibleSections("org-1")).toEqual([]);
    await expect(access.requireSection("org-1", "budgets")).rejects.toThrow("not found");
    permissions = ["budget.read"];
    expect(await access.loadVisibleSections("org-1")).toEqual(["budgets"]);
    await expect(access.requireSection("org-1", "budgets")).resolves.toBeUndefined();
  });

  test("data the user may not see looks as if it did not exist", async () => {
    await expect(access.loadForPage((api) => api.listProjects("org-1"))).rejects.toThrow("not found");
  });

  test("buttons follow the permissions", async () => {
    permissions = ["project.read"];
    expect(await access.can("org-1", "project.manage")).toBe(false);
    permissions = ["project.read", "project.manage"];
    expect(await access.can("org-1", "project.manage")).toBe(true);
  });
});

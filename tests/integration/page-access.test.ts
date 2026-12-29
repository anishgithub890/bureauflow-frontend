import { createMemoryStore } from "../support/memory-store";
import { beforeEach, describe, expect, test, vi } from "vitest";

const getAccessToken = vi.fn<(id?: string) => Promise<string | null>>();
const send = vi.fn<(request: Request) => Promise<Response>>();

let store = createMemoryStore();
vi.mock("@/server/runtime", () => ({
  getRuntime: () => ({ store, auth: { getAccessToken }, config: { apiUrl: "http://localhost:8080/api/v1" } }),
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

beforeEach(() => {
  vi.resetAllMocks();
  store = createMemoryStore();
  vi.stubGlobal("fetch", send);
  getAccessToken.mockResolvedValue("access");
  send.mockImplementation(async (request) =>
    request.url.endsWith("/me") ? Response.json({ data: me }) : new Response(null, { status: 403 }),
  );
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

  test("a section without permission looks as if it did not exist", async () => {
    await expect(access.requireSection("org-1", "budgets")).rejects.toThrow("not found");
    expect(await access.loadVisibleSections("org-1")).toEqual([]);
    send.mockResolvedValue(Response.json({ data: [] }));
    await expect(access.requireSection("org-1", "budgets")).resolves.toBeUndefined();
  });

  test("the menu is remembered for a minute, so that page loads do not use up the rate limit", async () => {
    let now = 0;
    store = createMemoryStore(() => now);
    const probes = () => send.mock.calls.filter(([request]) => !request.url.endsWith("/me")).length;
    await access.loadVisibleSections("org-1");
    await access.loadVisibleSections("org-1");
    expect(probes()).toBe(7);
    await access.loadVisibleSections("org-2");
    expect(probes()).toBe(14);
    now = 61_000;
    await access.loadVisibleSections("org-1");
    expect(probes()).toBe(21);
  });

  test("a remembered menu never opens a page", async () => {
    await store.set("menu:1:org-1", "budgets", 60);
    expect(await access.loadVisibleSections("org-1")).toEqual(["budgets"]);
    await expect(access.requireSection("org-1", "budgets")).rejects.toThrow("not found");
  });

  test("data the user may not see looks as if it did not exist", async () => {
    await expect(access.loadForPage((api) => api.listProjects("org-1"))).rejects.toThrow("not found");
  });

  test("only administrators may manage the organization", async () => {
    expect(await access.canAdminister("org-1")).toBe(false);
    send.mockResolvedValue(Response.json({ data: [] }));
    expect(await access.canAdminister("org-1")).toBe(true);
  });
});

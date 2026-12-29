import { describe, expect, test, vi } from "vitest";
import { ApiFailure, NotVisible, Unauthenticated } from "@/server/api-errors";
import { createServerApi } from "@/server/server-api";

const setup = (answer: () => Response | Promise<Response>) => {
  const send = vi.fn(async (request: Request) => {
    void request;
    return answer();
  });
  return { send, api: createServerApi({ apiUrl: "http://localhost:8080/api/v1", token: "access", send }) };
};

describe("server API", () => {
  test("loads the current user with the token", async () => {
    const me = { id: "1", email: "a@example.test", display_name: "Amira", organizations: [] };
    const { api, send } = setup(() => Response.json({ data: me }));
    expect(await api.loadMe()).toEqual(me);
    const request = send.mock.calls[0]![0];
    expect(request.url).toBe("http://localhost:8080/api/v1/me");
    expect(request.headers.get("authorization")).toBe("Bearer access");
  });

  test.each([
    [401, Unauthenticated],
    [503, ApiFailure],
  ])("turns status %i into the right error", async (status, expected) => {
    const { api } = setup(() => Response.json({ code: "x" }, { status }));
    await expect(api.loadMe()).rejects.toThrow(expected);
  });

  test("reports an unreachable API", async () => {
    const { api } = setup(() => Promise.reject(new TypeError("fetch failed")));
    await expect(api.loadMe()).rejects.toThrow(ApiFailure);
    await expect(api.probe("1")("/projects")).rejects.toThrow(ApiFailure);
  });

  test("a probe names the organization and returns the status", async () => {
    const { api, send } = setup(() => new Response(null, { status: 403 }));
    expect(await api.probe("org-1")("/budgets")).toBe(403);
    expect(send.mock.calls[0]![0].headers.get("x-organization-id")).toBe("org-1");
  });

  test("a probe finishes even if Next.js keeps a copy of the response", async () => {
    const { api } = setup(() => {
      const original = Response.json({ data: [] });
      original.clone();
      return original;
    });
    expect(await api.probe("org-1")("/projects")).toBe(200);
  });

  test("reads one page of a list for one organization", async () => {
    const { api, send } = setup(() => Response.json({ data: [{ id: "m1" }], meta: { next_cursor: "next" } }));
    expect(await api.listMembers("org-1", "abc")).toEqual({ items: [{ id: "m1" }], nextCursor: "next" });
    const request = send.mock.calls[0]![0];
    expect(request.url).toBe("http://localhost:8080/api/v1/members?cursor=abc");
    expect(request.headers.get("x-organization-id")).toBe("org-1");
  });

  test.each([400, 403, 404])("status %i means there is nothing here for this user", async (status) => {
    const { api } = setup(() => Response.json({ code: "x" }, { status }));
    await expect(api.listProjects("org-1")).rejects.toThrow(NotVisible);
    await expect(api.listSites("org-1", "p1")).rejects.toThrow(NotVisible);
    await expect(api.listCostCategories("org-1")).rejects.toThrow(NotVisible);
  });

  test("finds a project on a later page and stops there", async () => {
    const pages = [
      { data: [{ id: "p1" }], meta: { next_cursor: "two" } },
      { data: [{ id: "p2" }], meta: { next_cursor: "three" } },
    ];
    const { api, send } = setup(() => Response.json(pages.shift()));
    expect(await api.findProject("org-1", "p2")).toEqual({ id: "p2" });
    expect(send.mock.calls.map(([request]) => new URL(request.url).search)).toEqual([
      "?limit=100",
      "?cursor=two&limit=100",
    ]);
  });

  test("a project that is on no page is not visible", async () => {
    const { api } = setup(() => Response.json({ data: [], meta: {} }));
    await expect(api.findProject("org-1", "p1")).rejects.toThrow(NotVisible);
  });

  test("collects the active members of every page", async () => {
    const pages = [
      { data: [{ id: "m1", status: "ACTIVE" }], meta: { next_cursor: "two" } },
      {
        data: [
          { id: "m2", status: "REVOKED" },
          { id: "m3", status: "ACTIVE" },
        ],
        meta: { next_cursor: null },
      },
    ];
    const { api } = setup(() => Response.json(pages.shift()));
    expect((await api.listActiveMembers("org-1")).map(({ id }) => id)).toEqual(["m1", "m3"]);
  });
});

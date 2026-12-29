import { describe, expect, test, vi } from "vitest";
import { ApiFailure, NotVisible, TooManyRequests, Unauthenticated } from "@/server/api-errors";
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
    [429, TooManyRequests],
  ])("turns status %i into the right error", async (status, expected) => {
    const { api } = setup(() => Response.json({ code: "x" }, { status }));
    await expect(api.loadMe()).rejects.toThrow(expected);
  });

  test("reports an unreachable API", async () => {
    const { api } = setup(() => Promise.reject(new TypeError("fetch failed")));
    await expect(api.loadMe()).rejects.toThrow(ApiFailure);
  });

  test("loads the caller's permissions in one organization", async () => {
    const data = [{ key: "project.read", scope: "ORG" }];
    const { api, send } = setup(() => Response.json({ data }));
    expect(await api.loadPermissions("org-1")).toEqual(new Set(["project.read"]));
    expect(send.mock.calls[0]![0].headers.get("x-organization-id")).toBe("org-1");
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
    await expect(api.loadProject("org-1", "p1")).rejects.toThrow(NotVisible);
    await expect(api.listSites("org-1", "p1")).rejects.toThrow(NotVisible);
    await expect(api.listCostCategories("org-1")).rejects.toThrow(NotVisible);
  });

  test("loads one project", async () => {
    const { api, send } = setup(() => Response.json({ data: { id: "p2" } }));
    expect(await api.loadProject("org-1", "p2")).toEqual({ id: "p2" });
    expect(send.mock.calls[0]![0].url).toBe("http://localhost:8080/api/v1/projects/p2");
  });

  test("tells which open invitations have expired", async () => {
    const data = [
      { id: "i1", expires_at: "2000-01-01T00:00:00Z" },
      { id: "i2", expires_at: "2999-01-01T00:00:00Z" },
    ];
    const { api } = setup(() => Response.json({ data, meta: {} }));
    const invitations = await api.listOpenInvitations("org-1");
    expect(invitations.map(({ id, isExpired }) => [id, isExpired])).toEqual([
      ["i1", true],
      ["i2", false],
    ]);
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

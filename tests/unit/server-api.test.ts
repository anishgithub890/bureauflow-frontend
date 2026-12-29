import { describe, expect, test, vi } from "vitest";
import { ApiFailure, Unauthenticated } from "@/server/api-errors";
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
});

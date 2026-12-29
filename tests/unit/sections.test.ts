import { describe, expect, test, vi } from "vitest";
import { ApiFailure, Unauthenticated } from "@/server/api-errors";
import { canOpenSection, findVisibleSections } from "@/server/sections";

const answering = (statuses: Record<string, number>, fallback = 403) =>
  vi.fn(async (path: string) => statuses[path] ?? fallback);

describe("findVisibleSections", () => {
  test("shows only what the API allows, in menu order", async () => {
    const probe = answering({ "/audit-logs": 200, "/projects": 200, "/members": 200, "/workflows": 200 });
    expect(await findVisibleSections(probe)).toEqual(["projects", "members", "approval-rules", "audit-log"]);
  });

  test("shows nothing to a member without permissions", async () => {
    expect(await findVisibleSections(answering({}))).toEqual([]);
  });

  test("a failure is reported, not shown as a missing permission", async () => {
    await expect(findVisibleSections(answering({ "/budgets": 503 }))).rejects.toThrow(ApiFailure);
  });

  test("an ended session is recognised", async () => {
    await expect(findVisibleSections(answering({}, 401))).rejects.toThrow(Unauthenticated);
  });
});

test("canOpenSection asks about one section only", async () => {
  const probe = answering({ "/budgets": 200 });
  expect(await canOpenSection(probe, "budgets")).toBe(true);
  expect(await canOpenSection(probe, "requisitions")).toBe(false);
  expect(probe).toHaveBeenCalledTimes(2);
});

import { expect, test } from "vitest";
import { visibleSections } from "@/lib/sections";

test("shows only what the permissions allow, in menu order", () => {
  const permissions = new Set(["audit.read", "project.read", "member.manage", "workflow.manage"]);
  expect(visibleSections(permissions)).toEqual(["projects", "members", "company", "approval-rules", "audit-log"]);
});

test("shows nothing to a member without permissions", () => {
  expect(visibleSections(new Set())).toEqual([]);
});

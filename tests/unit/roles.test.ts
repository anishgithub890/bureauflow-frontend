import { describe, expect, test } from "vitest";
import { describeRoles, roleSelection } from "@/lib/roles";

const messageFor = (roles: string[]) => roleSelection.safeParse(roles).error?.issues[0]?.message;

describe("roles", () => {
  test("are shown with their names, in a fixed order", () => {
    expect(describeRoles(["auditor", "tenant_admin"])).toBe("Administrator, Auditor");
    expect(describeRoles([])).toBe("No roles");
  });

  test.each([
    [[], "Choose at least one role."],
    [["finance_approver", "payment_recorder"], /two different people/],
    [["auditor", "requester"], /cannot be combined/],
  ])("%j is refused", (roles, message) => {
    expect(messageFor(roles)).toMatch(message);
  });

  test.each([[["auditor"]], [["tenant_admin", "requester", "finance_approver"]]])("%j is allowed", (roles) => {
    expect(messageFor(roles)).toBeUndefined();
  });
});

import { z } from "zod";
import type { components } from "@/generated/api";

export type RoleKey = components["schemas"]["RoleKey"];

/** The fixed roles, in the order they are shown. */
export const ROLES = {
  tenant_admin: { label: "Administrator", help: "Manages people, projects and approval rules." },
  requester: { label: "Requester", help: "Asks for purchases on assigned projects." },
  project_manager: { label: "Project manager", help: "Approves requests and watches budgets of assigned projects." },
  procurement_officer: { label: "Procurement officer", help: "Handles suppliers, quotations and purchase orders." },
  receiver: { label: "Receiver", help: "Records deliveries on assigned projects." },
  finance_approver: { label: "Finance approver", help: "Sets budgets and gives the financial approval." },
  payment_recorder: { label: "Payment recorder", help: "Records invoices and payments." },
  auditor: { label: "Auditor", help: "Reads everything and changes nothing." },
} as const satisfies Record<RoleKey, Readonly<{ label: string; help: string }>>;

const ROLE_KEYS = Object.keys(ROLES) as RoleKey[];

export const ROLE_OPTIONS = ROLE_KEYS.map((value) => ({ value, ...ROLES[value] }));

export function describeRoles(roles: readonly RoleKey[]): string {
  const labels = ROLE_KEYS.filter((key) => roles.includes(key)).map((key) => ROLES[key].label);
  return labels.join(", ") || "No roles";
}

/** The API's rules for combining roles, checked early for quick feedback. */
export const roleSelection = z
  .array(z.enum(ROLE_KEYS))
  .min(1, "Choose at least one role.")
  .refine((roles) => !(roles.includes("finance_approver") && roles.includes("payment_recorder")), {
    message: "Finance approver and payment recorder must be two different people.",
  })
  .refine((roles) => !roles.includes("auditor") || roles.length === 1, {
    message: "Auditor cannot be combined with another role.",
  });

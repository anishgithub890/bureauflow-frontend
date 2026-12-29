import type { paths } from "@/generated/api";

type Section = Readonly<{
  label: string;
  description: string;
  /** A list the user can read only with the permission this section needs. */
  probe: keyof paths;
}>;

/** The parts of the app, in menu order. A section appears only if the API lets the user read its list. */
export const SECTIONS = {
  requisitions: {
    label: "Requisitions",
    description: "Ask for something to be bought and follow its progress.",
    probe: "/requisitions",
  },
  approvals: {
    label: "Approvals",
    description: "Decide on requests that are waiting for you.",
    probe: "/approval-tasks",
  },
  projects: {
    label: "Projects",
    description: "See projects, their sites and the people assigned to them.",
    probe: "/projects",
  },
  budgets: {
    label: "Budgets",
    description: "See what is allocated, reserved, committed, spent and available.",
    probe: "/budgets",
  },
  members: { label: "Members", description: "Invite people and decide what they may do.", probe: "/members" },
  "approval-rules": {
    label: "Approval rules",
    description: "Choose who approves requests, and in which order.",
    probe: "/workflows",
  },
  "audit-log": { label: "Audit log", description: "See who changed what, and when.", probe: "/audit-logs" },
} as const satisfies Record<string, Section>;

export type SectionKey = keyof typeof SECTIONS;

export const SECTION_KEYS = Object.keys(SECTIONS) as readonly SectionKey[];

export function isSectionKey(value: string): value is SectionKey {
  return Object.hasOwn(SECTIONS, value);
}

/** The address of a page inside an organization. */
export function organizationPath(slug: string, page: SectionKey | "dashboard" = "dashboard"): string {
  return `/o/${slug}/${page}`;
}

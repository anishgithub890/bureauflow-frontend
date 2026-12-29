type Section = Readonly<{
  label: string;
  description: string;
  /** What the user needs to open it. The names are in section 7 of the backend's LLD. */
  permission: string;
}>;

/** The parts of the app, in menu order. A section appears only if the user has its permission. */
export const SECTIONS = {
  requisitions: {
    label: "Requisitions",
    description: "Ask for something to be bought and follow its progress.",
    permission: "requisition.read",
  },
  approvals: {
    label: "Approvals",
    description: "Decide on requests that are waiting for you.",
    permission: "approval.decide",
  },
  "purchase-orders": {
    label: "Purchase orders",
    description: "Order from suppliers and record what arrives.",
    permission: "po.read",
  },
  invoices: {
    label: "Invoices",
    description: "Check supplier invoices against orders and deliveries, and record payments.",
    permission: "invoice.read",
  },
  suppliers: {
    label: "Suppliers",
    description: "Keep the companies you buy from up to date.",
    permission: "supplier.read",
  },
  projects: {
    label: "Projects",
    description: "See projects, their sites and the people assigned to them.",
    permission: "project.read",
  },
  budgets: {
    label: "Budgets",
    description: "See what is allocated, reserved, committed, spent and available.",
    permission: "budget.read",
  },
  reports: {
    label: "Reports",
    description: "See spending by project, and everything that is late.",
    permission: "requisition.read",
  },
  members: { label: "Members", description: "Invite people and decide what they may do.", permission: "member.manage" },
  company: {
    label: "Company details",
    description: "Set the name, address and tax number printed on purchase orders.",
    permission: "member.manage",
  },
  "approval-rules": {
    label: "Approval rules",
    description: "Choose who approves requests, and in which order.",
    permission: "workflow.manage",
  },
  "audit-log": { label: "Audit log", description: "See who changed what, and when.", permission: "audit.read" },
} as const satisfies Record<string, Section>;

export type SectionKey = keyof typeof SECTIONS;

export const SECTION_KEYS = Object.keys(SECTIONS) as readonly SectionKey[];

export function isSectionKey(value: string): value is SectionKey {
  return Object.hasOwn(SECTIONS, value);
}

/** The sections to show, in menu order. */
export function visibleSections(permissions: ReadonlySet<string>): SectionKey[] {
  return SECTION_KEYS.filter((key) => permissions.has(SECTIONS[key].permission));
}

/** The address of a page inside an organization. */
export function organizationPath(slug: string, page: SectionKey | "dashboard" = "dashboard"): string {
  return `/o/${slug}/${page}`;
}

import { organizationPath, type SectionKey } from "./sections";

/** Documents that have files, comments and a history. The names are the ones in the API's addresses. */
export type DocumentKind = "requisitions" | "purchase-orders" | "invoices";

const SECTION_OF = {
  REQUISITION: "requisitions",
  PURCHASE_ORDER: "purchase-orders",
  INVOICE: "invoices",
  BUDGET: "budgets",
} as const satisfies Record<string, SectionKey>;

/** The page of a document the API points to, for example from a notification. */
export const documentPath = (slug: string, type: keyof typeof SECTION_OF, id: string): string =>
  `${organizationPath(slug, SECTION_OF[type])}/${id}`;

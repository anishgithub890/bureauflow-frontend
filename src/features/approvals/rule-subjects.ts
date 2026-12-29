import type { Schema } from "@/lib/api-types";

/** What each approval rule is about. */
export const RULE_SUBJECTS: Record<Schema<"SubjectType">, string> = {
  REQUISITION: "requisitions",
  PURCHASE_ORDER: "purchase orders",
};

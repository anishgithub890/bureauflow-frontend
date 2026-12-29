import "server-only";
import type { Schema } from "@/lib/api-types";
import { can, loadForPage } from "./page-access";

const NOTHING = { quotations: [], order: undefined, canBuy: false, canReadQuotations: false } as const;

/** What procurement has done for a request so far. Empty for people who may not see it. */
export async function loadBuying(organizationId: string, { id, state }: Pick<Schema<"Requisition">, "id" | "state">) {
  if (state !== "APPROVED" && state !== "ORDERED") return NOTHING;
  const [canReadQuotations, canReadOrders, canBuy] = await Promise.all([
    can(organizationId, "quotation.read"),
    can(organizationId, "po.read"),
    can(organizationId, "po.manage"),
  ]);
  const [quotations, orders] = await Promise.all([
    canReadQuotations ? loadForPage((api) => api.listQuotations(organizationId, id)) : [],
    canReadOrders ? loadForPage((api) => api.listOrders(organizationId, { requisition_id: id })) : { items: [] },
  ]);
  /** A request has at most one order that was not cancelled */
  const order = orders.items.find((item) => item.state !== "CANCELLED");
  return { quotations, order, canBuy, canReadQuotations };
}

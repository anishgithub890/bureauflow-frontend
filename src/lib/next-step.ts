import type { Schema } from "./api-types";

/** The way of a purchase, in the words the user sees. */
export const STAGES = ["Request", "Approval", "Quotations", "Order", "Delivery", "Invoice"] as const;

/** Null means that the purchase was stopped. */
export type Stage = (typeof STAGES)[number] | "Done" | null;

const REQUISITION_STAGES: Record<Schema<"RequisitionState">, Stage> = {
  DRAFT: "Request",
  IN_REVIEW: "Approval",
  APPROVED: "Quotations",
  ORDERED: "Delivery",
  REJECTED: null,
  CANCELLED: null,
};

const ORDER_STAGES: Record<Schema<"PurchaseOrderState">, Stage> = {
  DRAFT: "Order",
  PENDING_APPROVAL: "Order",
  APPROVED: "Order",
  ISSUED: "Delivery",
  PARTIALLY_RECEIVED: "Delivery",
  RECEIVED: "Invoice",
  CLOSED: "Done",
  CANCELLED: null,
};

export const requisitionStage = (state: Schema<"RequisitionState">): Stage => REQUISITION_STAGES[state];
export const orderStage = (state: Schema<"PurchaseOrderState">): Stage => ORDER_STAGES[state];

const AFTER_ISSUE: readonly Schema<"PurchaseOrderState">[] = ["ISSUED", "PARTIALLY_RECEIVED", "RECEIVED"];

/** Goods and invoices are only possible while an order is running. */
export const canBeInvoiced = (state: Schema<"PurchaseOrderState">): boolean => AFTER_ISSUE.includes(state);

type RequestSituation = Readonly<{
  isOwner: boolean;
  canBuy: boolean;
  finishedQuotations: number;
  hasSelection: boolean;
  hasOrder: boolean;
}>;

function buyingStep({ canBuy, finishedQuotations, hasSelection, hasOrder }: RequestSituation): string {
  if (!canBuy) return "Nothing to do for you. Procurement now asks suppliers for prices and places the order.";
  if (hasOrder) return "Continue with the order below.";
  if (hasSelection) return "Create the order from the selected quotation.";
  if (finishedQuotations > 0) return "Compare the prices and select the best offer. You can also add more quotations.";
  return "Ask suppliers for prices. Add a quotation for each answer you get.";
}

/** One sentence that tells this user what to do with a request, or undefined if there is nothing to say. */
export function requisitionNextStep(
  state: Schema<"RequisitionState">,
  situation: RequestSituation,
): string | undefined {
  if (state === "DRAFT") return situation.isOwner ? "Check the request, then submit it for approval." : undefined;
  if (state === "IN_REVIEW") return "Wait for the approval. You can see below whose turn it is.";
  if (state === "APPROVED") return buyingStep(situation);
  if (state === "REJECTED" && situation.isOwner)
    return "Read the reason below. If you still need it, start a new request.";
  return undefined;
}

type OrderSituation = Readonly<{
  canManage: boolean;
  canIssue: boolean;
  canReceive: boolean;
  /** The last approval said no */
  wasRejected: boolean;
}>;

/** The same for an order. */
export function orderNextStep(
  state: Schema<"PurchaseOrderState">,
  { canManage, canIssue, canReceive, wasRejected }: OrderSituation,
): string | undefined {
  if (state === "PENDING_APPROVAL") return "Wait for the approval. You can see below whose turn it is.";
  if (canReceive && (state === "ISSUED" || state === "PARTIALLY_RECEIVED")) {
    return "When goods come, record what arrives and what you refuse.";
  }
  if (canIssue && state === "APPROVED") return "Issue the order. It then gets its number and can be printed.";
  if (!canManage) return undefined;
  if (state === "DRAFT") {
    return wasRejected
      ? "The order was rejected. Read the reason below, change the delivery or cancel the order, then try again."
      : "Check the delivery date and address, then submit it for approval.";
  }
  if (state === "ISSUED") return "Print the order and send it to the supplier. Then wait for the delivery.";
  if (state === "PARTIALLY_RECEIVED") return "Wait for the rest. End the delivery if nothing more will come.";
  if (state === "RECEIVED") return "When every invoice is paid, close the order.";
  return undefined;
}

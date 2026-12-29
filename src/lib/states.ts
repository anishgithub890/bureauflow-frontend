import type { Status } from "@/components/status-badge";
import type { Schema } from "./api-types";

// What each state of a document is called, in one place.

export const REQUISITION_STATES: Record<Schema<"RequisitionState">, Status> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  IN_REVIEW: { label: "Waiting for approval", tone: "active" },
  APPROVED: { label: "Approved", tone: "active" },
  ORDERED: { label: "Ordered", tone: "done" },
  REJECTED: { label: "Rejected", tone: "problem" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const TASK_STATES: Record<Schema<"ApprovalTaskState">, Status> = {
  PENDING: { label: "Waiting", tone: "active" },
  APPROVED: { label: "Approved", tone: "done" },
  REJECTED: { label: "Rejected", tone: "problem" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const ADJUSTMENT_STATES: Record<Schema<"BudgetAdjustment">["state"], Status> = {
  PENDING: { label: "Waiting for approval", tone: "active" },
  APPROVED: { label: "Approved", tone: "done" },
  REJECTED: { label: "Rejected", tone: "problem" },
};

export const QUOTATION_STATES: Record<Schema<"QuotationState">, Status> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  RECORDED: { label: "Ready to compare", tone: "active" },
  SELECTED: { label: "Selected", tone: "done" },
  NOT_SELECTED: { label: "Not selected", tone: "neutral" },
};

export const ORDER_STATES: Record<Schema<"PurchaseOrderState">, Status> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_APPROVAL: { label: "Waiting for approval", tone: "active" },
  APPROVED: { label: "Approved, not sent", tone: "active" },
  ISSUED: { label: "Issued", tone: "active" },
  PARTIALLY_RECEIVED: { label: "Partly delivered", tone: "active" },
  RECEIVED: { label: "Delivered", tone: "active" },
  CLOSED: { label: "Closed", tone: "done" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const RECEIPT_STATES: Record<Schema<"ReceiptState">, Status> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  POSTED: { label: "Confirmed", tone: "done" },
  REVERSED: { label: "Reversed", tone: "problem" },
};

export const INVOICE_STATES: Record<Schema<"InvoiceState">, Status> = {
  DRAFT: { label: "Not checked", tone: "neutral" },
  MATCH_PENDING: { label: "Needs a new check", tone: "active" },
  MATCHED: { label: "Matches", tone: "active" },
  EXCEPTION: { label: "Does not match", tone: "problem" },
  AUTHORIZED: { label: "Authorized", tone: "active" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "active" },
  PAID: { label: "Paid", tone: "done" },
  VOIDED: { label: "Voided", tone: "neutral" },
  REVERSED: { label: "Reversed", tone: "problem" },
};

export const PAYMENT_STATES: Record<Schema<"PaymentState">, Status> = {
  RECORDED: { label: "Recorded", tone: "done" },
  REVERSED: { label: "Reversed", tone: "problem" },
};

export const FILE_STATES: Record<Schema<"AttachmentState">, Status> = {
  PENDING_UPLOAD: { label: "Not sent yet", tone: "neutral" },
  QUARANTINED: { label: "Being checked", tone: "active" },
  CLEAN: { label: "Checked", tone: "done" },
  REJECTED: { label: "Refused", tone: "problem" },
};

export const stateOptions = (states: Record<string, Status>) =>
  Object.entries(states).map(([value, { label }]) => ({ value, label }));

export const stateKeys = <State extends string>(states: Record<State, Status>) => Object.keys(states) as State[];

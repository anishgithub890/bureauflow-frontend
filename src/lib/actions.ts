import type { Schema } from "./api-types";

/** What the API records, in plain words. The list may grow, so unknown actions have a neutral text. */
const ACTIONS: Record<string, string> = {
  "approval_task.refresh_candidates": "People who may approve updated",
  "attachment.reject": "File refused",
  "attachment.upload": "File added",
  "budget.create": "Budget created",
  "budget_adjustment.approve": "Budget change approved",
  "budget_adjustment.propose": "Budget change proposed",
  "budget_adjustment.reject": "Budget change rejected",
  "comment.create": "Comment added",
  "cost_category.create": "Cost category added",
  "cost_category.update": "Cost category changed",
  "invitation.create": "Person invited",
  "invitation.revoke": "Invitation withdrawn",
  "invoice.authorize": "Invoice authorized",
  "invoice.create": "Invoice entered",
  "invoice.match": "Invoice checked",
  "invoice.reverse": "Invoice reversed",
  "invoice.update": "Invoice corrected",
  "invoice.void": "Invoice voided",
  "member.join": "Person joined",
  "member.revoke": "Access removed",
  "member.set_roles": "Roles changed",
  "organization.create": "Organization created",
  "organization.update": "Company details changed",
  "payment.record": "Payment recorded",
  "payment.reverse": "Payment reversed",
  "project.create": "Project added",
  "project.set_members": "People assigned to the project",
  "project.update": "Project changed",
  "purchase_order.approve": "Order approved",
  "purchase_order.cancel": "Order cancelled",
  "purchase_order.close": "Order closed",
  "purchase_order.create": "Order created",
  "purchase_order.issue": "Order issued",
  "purchase_order.reject": "Order rejected",
  "purchase_order.reopen": "Order opened again",
  "purchase_order.short_close": "Delivery ended early",
  "purchase_order.submit": "Order submitted for approval",
  "purchase_order.update": "Order changed",
  "quotation.create": "Quotation added",
  "quotation.record": "Quotation finished",
  "quotation.select": "Quotation selected",
  "quotation.update": "Quotation changed",
  "receipt.create": "Delivery written down",
  "receipt.post": "Delivery confirmed",
  "receipt.reverse": "Delivery reversed",
  "receipt.update": "Delivery changed",
  "report.export": "Report downloaded",
  "requisition.approve": "Approved",
  "requisition.cancel": "Request cancelled",
  "requisition.create": "Request created",
  "requisition.order": "Request ordered",
  "requisition.reject": "Rejected",
  "requisition.submit": "Submitted for approval",
  "requisition.update": "Request changed",
  "site.create": "Site added",
  "site.update": "Site changed",
  "supplier.create": "Supplier added",
  "supplier.update": "Supplier changed",
  "workflow.publish": "Approval rule changed",
};

export const nameOfAction = (action: string): string => ACTIONS[action] ?? "Something was changed";

/** Why a file was refused, in a few words. The file itself says what to do. */
const FILE_PROBLEMS: Record<string, string> = {
  MISSING: "it did not arrive",
  WRONG_TYPE: "its content is not what its name says",
  TOO_LARGE: "it is too large",
  MALWARE: "it contains a virus",
  UNSCANNABLE: "it could not be checked",
} satisfies Record<Schema<"AttachmentRejection">, string>;

type Entry = Pick<Schema<"TimelineEntry">, "action" | "step" | "decision" | "reason" | "file_name">;

/** One line of a document's history. */
export function describeEntry({ action, step, decision, reason, file_name: file }: Entry): string {
  const decided = decision === "APPROVED" ? "Approved" : "Rejected";
  const what = decision ? `${decided}${step ? ` at step “${step}”` : ""}` : nameOfAction(action);
  const why = action === "attachment.reject" ? FILE_PROBLEMS[reason ?? ""] : reason && `“${reason}”`;
  return [what, file, why].filter(Boolean).join(": ");
}

import type { Schema } from "@/lib/api-types";

export type InvoiceSituation = Readonly<{
  canEnter: boolean;
  canAuthorize: boolean;
  canPay: boolean;
  isEnteredByUser: boolean;
  isAuthorizedByUser: boolean;
}>;

function exceptionStep({ isEnteredByUser }: InvoiceSituation): string {
  if (isEnteredByUser) {
    return "Correct the invoice if you made a typing mistake. If goods are missing, wait for the delivery and check again. If the invoice is wrong, void it and ask the supplier for a new one.";
  }
  return "Only the person who entered it can correct it. If goods are missing, wait for the delivery and check again.";
}

/** One sentence that tells this user what to do with an invoice, or undefined if there is nothing to do. */
export function invoiceNextStep(state: Schema<"InvoiceState">, user: InvoiceSituation): string | undefined {
  const { canEnter, canAuthorize, canPay, isEnteredByUser, isAuthorizedByUser } = user;
  const canCheck = canEnter || canAuthorize;
  if (state === "EXCEPTION" && canCheck) return exceptionStep(user);
  if ((state === "DRAFT" || state === "MATCH_PENDING") && canCheck) {
    return "Check the invoice against the order and the deliveries.";
  }
  if (state === "MATCHED" && canCheck) {
    if (isEnteredByUser) return "Someone else must authorize it, because you entered it.";
    return canAuthorize
      ? "Everything matches. Authorize it, so that it can be paid."
      : "Wait for finance to authorize it.";
  }
  if ((state === "AUTHORIZED" || state === "PARTIALLY_PAID") && canPay) {
    return isAuthorizedByUser
      ? "Someone else must record the payment, because you authorized the invoice."
      : "Pay it at your bank, then record the payment here.";
  }
  return undefined;
}

"use client";

import { ReasonDialog } from "@/components/reason-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PAYMENT_STATES } from "@/lib/states";

type Props = Readonly<{ organizationId: string; payments: readonly Schema<"Payment">[]; canReverse: boolean }>;

/** The payments of an invoice, also the ones that were taken back. */
export function PaymentList({ organizationId, payments, canReverse }: Props) {
  return (
    <ul className="divide-y rounded-lg border bg-card">
      {payments.map(({ id, reference, state, amount_minor: amount, paid_on: day, recorded_by: person, reversal }) => (
        <li key={id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="grid min-w-0 basis-full gap-0.5 sm:flex-1 sm:basis-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
              {reference} <StatusBadge {...PAYMENT_STATES[state]} />
            </p>
            <p className="text-sm text-muted-foreground">
              Paid on {formatDate(day)}, recorded by {person.display_name}
            </p>
            {reversal && (
              <p className="text-sm">
                Reversed by {reversal.reversed_by.display_name}: “{reversal.reason}”
              </p>
            )}
          </div>
          <p className="font-medium tabular-nums">{formatMoney(amount)}</p>
          {canReverse && state === "RECORDED" && (
            <ReasonDialog
              trigger={
                <Button variant="outline" size="sm">
                  Reverse <span className="sr-only">payment {reference}</span>
                </Button>
              }
              title={`Reverse payment ${reference}?`}
              description="Use this if it was recorded by mistake or the bank sent it back. The invoice is owed again."
              action="Reverse payment"
              isDestructive
              save={(reason, key) => {
                const params = { ...onceInOrganization(organizationId, key), path: { id } };
                return dataOf(browserApi().POST("/payments/{id}/reverse", { params, body: { reason } }));
              }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

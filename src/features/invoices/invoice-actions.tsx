"use client";

import Link from "next/link";
import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { ProblemAlert } from "@/components/problem-alert";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization, onceInOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";

type InvoiceProps = Readonly<{ organizationId: string; invoice: Schema<"Invoice"> }>;

const paramsOf = (organizationId: string, id: string, key: string) => ({
  ...onceInOrganization(organizationId, key),
  path: { id },
});

function CheckInvoice({ organizationId, invoice: { id, state } }: InvoiceProps) {
  const check = useSave(() => {
    const params = { ...inOrganization(organizationId), path: { id } };
    return dataOf(browserApi().POST("/invoices/{id}/match", { params }));
  });
  return (
    <>
      <Button variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
        {check.isPending ? "Checking…" : state === "EXCEPTION" ? "Check again" : "Check invoice"}
      </Button>
      {check.error && (
        <div className="order-last basis-full">
          <ProblemAlert error={check.error} />
        </div>
      )}
    </>
  );
}

function AuthorizeInvoice({ organizationId, invoice: { id } }: InvoiceProps) {
  const authorize = (key: string) =>
    dataOf(browserApi().POST("/invoices/{id}/authorize", { params: paramsOf(organizationId, id, key) }));
  return (
    <ActionDialog
      trigger={<Button>Authorize</Button>}
      title="Authorize this invoice?"
      description="It is checked once more, then counted as spent. Someone else can then record its payment."
    >
      {(close) => <ConfirmForm action="Authorize" confirm={authorize} onSaved={close} />}
    </ActionDialog>
  );
}

function VoidInvoice({ organizationId, invoice: { id } }: InvoiceProps) {
  return (
    <ReasonDialog
      trigger={<Button variant="outline">Void</Button>}
      title="Void this invoice?"
      description="Use this if the invoice is wrong. Its number can then be entered again."
      action="Void invoice"
      isDestructive
      save={(reason, key) => {
        const params = paramsOf(organizationId, id, key);
        return dataOf(browserApi().POST("/invoices/{id}/void", { params, body: { reason } }));
      }}
    />
  );
}

function ReverseInvoice({ organizationId, invoice: { id } }: InvoiceProps) {
  return (
    <ReasonDialog
      trigger={<Button variant="outline">Reverse</Button>}
      title="Reverse this invoice?"
      description="It no longer counts as spent, and its goods and its number can be invoiced again."
      action="Reverse invoice"
      isDestructive
      save={(reason, key) => {
        const params = paramsOf(organizationId, id, key);
        return dataOf(browserApi().POST("/invoices/{id}/reverse", { params, body: { reason } }));
      }}
    />
  );
}

type Props = InvoiceProps &
  Readonly<{ editHref: string; canEnter: boolean; canAuthorize: boolean; isEnteredByUser: boolean }>;

/** The next steps that fit the state of an invoice and what the user may do. */
export function InvoiceActions({ editHref, canEnter, canAuthorize, isEnteredByUser, ...props }: Props) {
  const { state } = props.invoice;
  const isUnchecked = state === "DRAFT" || state === "MATCH_PENDING" || state === "EXCEPTION";
  const isOpen = isUnchecked || state === "MATCHED";
  return (
    <>
      {isOpen && canEnter && <VoidInvoice {...props} />}
      {isOpen && canEnter && isEnteredByUser && (
        <Button asChild variant="outline">
          <Link href={editHref}>Correct</Link>
        </Button>
      )}
      {isUnchecked && (canEnter || canAuthorize) && <CheckInvoice {...props} />}
      {(state === "MATCHED" || state === "MATCH_PENDING") && canAuthorize && !isEnteredByUser && (
        <AuthorizeInvoice {...props} />
      )}
      {state === "AUTHORIZED" && canAuthorize && <ReverseInvoice {...props} />}
    </>
  );
}

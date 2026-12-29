import type { Metadata } from "next";
import Link from "next/link";
import { DocumentActivity } from "@/features/activity/document-activity";
import { Details } from "@/components/details";
import { EmptyState } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { PriceLines } from "@/components/price-lines";
import { NextStep } from "@/components/purchase-progress";
import { StatusBadge } from "@/components/status-badge";
import { InvoiceActions } from "@/features/invoices/invoice-actions";
import { MatchResult } from "@/features/invoices/match-result";
import { invoiceNextStep } from "@/features/invoices/next-step";
import { PaymentList } from "@/features/payments/payment-list";
import { RecordPayment } from "@/features/payments/record-payment";
import { FilesSection } from "@/features/files/files-section";
import type { Schema } from "@/lib/api-types";
import { formatDate, formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { formatMoney } from "@/lib/money";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { INVOICE_STATES } from "@/lib/states";
import { can, loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Invoice" };

function invoiceFacts(invoice: Schema<"Invoice">, slug: string) {
  const { authorized_by: authorizer, authorized_at: authorizedAt, reversal, paid_minor: paid, gross_minor } = invoice;
  return [
    { label: "Supplier", value: invoice.supplier.name },
    {
      label: "Order",
      value: (
        <Link
          href={documentPath(slug, "PURCHASE_ORDER", invoice.purchase_order_id)}
          className="text-primary underline underline-offset-4"
        >
          {invoice.purchase_order_number}
        </Link>
      ),
    },
    { label: "Invoice date", value: formatDate(invoice.invoice_date) },
    { label: "Due date", value: invoice.due_date && formatDate(invoice.due_date) },
    { label: "Total on the invoice", value: formatMoney(invoice.stated_gross_minor) },
    { label: "Paid", value: `${formatMoney(paid)} of ${formatMoney(gross_minor)}` },
    { label: "Entered by", value: invoice.entered_by.display_name },
    {
      label: "Authorized by",
      value: authorizer && `${authorizer.display_name}${authorizedAt ? `, ${formatTime(authorizedAt)}` : ""}`,
    },
    { label: "Withdrawn by", value: reversal?.reversed_by.display_name },
    { label: "Why it was withdrawn", value: reversal?.reason },
  ];
}

export default async function InvoicePage({ params }: PageProps<"/o/[organization]/invoices/[invoice]">) {
  const { organization: slug, invoice: invoiceId } = await params;
  const { id } = await requireOrganization(slug);
  const [me, invoice, payments, canEnter, canAuthorize, canPay] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.loadInvoice(id, invoiceId)),
    loadForPage((api) => api.listPayments(id, invoiceId)),
    can(id, "invoice.enter"),
    can(id, "invoice.authorize"),
    can(id, "payment.record"),
  ]);
  const path = organizationPath(slug, "invoices");
  const { state } = invoice;
  const isEnteredByUser = invoice.entered_by.id === me.id;
  const isAuthorizedByUser = invoice.authorized_by?.id === me.id;
  const isOwed = state === "AUTHORIZED" || state === "PARTIALLY_PAID";
  const wasAuthorized = isOwed || state === "PAID" || payments.length > 0;
  return (
    <Page
      title={`Invoice ${invoice.supplier_number}`}
      intro={<StatusBadge {...INVOICE_STATES[state]} />}
      back={{ href: path, label: SECTIONS.invoices.label }}
      actions={
        <>
          <InvoiceActions
            organizationId={id}
            invoice={invoice}
            editHref={`${path}/${invoiceId}/edit`}
            canEnter={canEnter}
            canAuthorize={canAuthorize}
            isEnteredByUser={isEnteredByUser}
          />
          {isOwed && canPay && !isAuthorizedByUser && <RecordPayment organizationId={id} invoice={invoice} />}
        </>
      }
    >
      <NextStep>
        {invoiceNextStep(state, { canEnter, canAuthorize, canPay, isEnteredByUser, isAuthorizedByUser })}
      </NextStep>
      {invoice.possible_duplicate && (
        <p className="rounded-lg border border-destructive/40 bg-card px-4 py-3">
          <span className="font-semibold">Is this invoice here twice?</span> Another one from this supplier has nearly
          the same number, or the same date and total. Compare them before you go on.
        </p>
      )}
      <Details items={invoiceFacts(invoice, slug)} />
      <PageSection title="Check against order and deliveries">
        <MatchResult invoice={invoice} />
      </PageSection>
      <PageSection title="Items on the invoice">
        <PriceLines caption="Invoiced lines" lines={invoice.lines} totals={invoice} />
      </PageSection>
      {wasAuthorized && (
        <PageSection title="Payments">
          {payments.length > 0 ? (
            <PaymentList organizationId={id} payments={payments} canReverse={canPay} />
          ) : (
            <EmptyState>Nothing has been paid yet.</EmptyState>
          )}
        </PageSection>
      )}
      <FilesSection
        organizationId={id}
        type="INVOICE"
        id={invoiceId}
        intro="The scan or photo of the invoice."
        canAdd={canEnter}
      />
      <DocumentActivity organizationId={id} kind="invoices" id={invoiceId} />
    </Page>
  );
}

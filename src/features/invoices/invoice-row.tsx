import { LinkRow } from "@/components/link-list";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { formatMoney } from "@/lib/money";
import { INVOICE_STATES } from "@/lib/states";

type Props = Readonly<{ slug: string; invoice: Schema<"InvoiceSummary"> }>;

export function InvoiceRow({ slug, invoice }: Props) {
  return (
    <LinkRow
      href={documentPath(slug, "INVOICE", invoice.id)}
      title={invoice.supplier_number}
      status={
        <>
          <StatusBadge {...INVOICE_STATES[invoice.state]} />
          {invoice.possible_duplicate && <StatusBadge label="Maybe entered twice" tone="problem" />}
        </>
      }
      description={[
        invoice.supplier.name,
        invoice.purchase_order_number,
        invoice.due_date ? `due on ${formatDate(invoice.due_date)}` : `dated ${formatDate(invoice.invoice_date)}`,
      ].join(" · ")}
      amount={formatMoney(invoice.gross_minor)}
    />
  );
}

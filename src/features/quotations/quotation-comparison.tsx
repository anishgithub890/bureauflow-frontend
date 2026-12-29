import type { ReactNode } from "react";
import { DataTable } from "@/components/data-table";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";

type Quotation = Schema<"Quotation">;
type Props = Readonly<{
  requestedLines: readonly Schema<"RequisitionLine">[];
  /** Only complete ones, so that the totals are comparable */
  quotations: readonly Quotation[];
}>;

function priceOf(quotation: Quotation, lineId: string): string {
  const line = quotation.lines.find(({ requisition_line_id: id }) => id === lineId);
  return line ? formatMoney(line.unit_price_minor) : "No price";
}

function chargesOf(quotation: Quotation): string {
  const charges = quotation.lines.filter(({ kind }) => kind === "CHARGE");
  return charges.length > 0 ? formatMoney(charges.reduce((sum, line) => sum + line.unit_price_minor, 0)) : "–";
}

/** Offers side by side: one column per supplier. */
export function QuotationComparison({ requestedLines, quotations }: Props) {
  const lowest = Math.min(...quotations.map(({ gross_minor: total }) => total));
  const row = (key: string, label: string, show: (quotation: Quotation) => ReactNode) => ({
    key,
    cells: [label, ...quotations.map(show)],
  });
  const dayOf = (day?: string) => (day ? formatDate(day) : "–");
  return (
    <DataTable
      caption="Comparison of quotations"
      columns={[
        { label: "Item" },
        ...quotations.map(({ supplier, reference }) => ({
          label: reference ? `${supplier.name} (${reference})` : supplier.name,
          isNumber: true,
        })),
      ]}
      rows={[
        ...requestedLines.map(({ id, description, quantity, unit }) =>
          row(id, `${description}, ${formatQuantity(quantity)} ${unit}`, (quotation) => priceOf(quotation, id)),
        ),
        row("charges", "Extra charges", chargesOf),
        row("net", "Net", ({ net_minor: net }) => formatMoney(net)),
        row("total", "Total with VAT", ({ gross_minor: total }) => (
          <span className="font-semibold">
            {formatMoney(total)}
            {total === lowest && <span className="text-primary"> Lowest</span>}
          </span>
        )),
        row("delivery", "Delivery", ({ delivery_date: day }) => dayOf(day)),
        row("valid", "Valid until", ({ valid_until: day }) => dayOf(day)),
      ]}
    />
  );
}

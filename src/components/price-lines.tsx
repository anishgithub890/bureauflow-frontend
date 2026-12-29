import { DataTable } from "@/components/data-table";
import type { Schema } from "@/lib/api-types";
import { formatMoney, formatPercent } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";

type Line = Pick<
  Schema<"PriceLine">,
  "id" | "description" | "unit" | "quantity" | "unit_price_minor" | "tax_rate_bps" | "net_minor"
>;
type Props = Readonly<{
  caption: string;
  lines: readonly Line[];
  totals: Readonly<{ net_minor: number; tax_minor: number; gross_minor: number }>;
}>;

/** Lines with prices, and the totals below. Requests, quotations and orders all look like this. */
export function PriceLines({ caption, lines, totals }: Props) {
  return (
    <DataTable
      caption={caption}
      columns={[
        { label: "Description" },
        { label: "Quantity", isNumber: true },
        { label: "Unit price", isNumber: true },
        { label: "VAT", isNumber: true },
        { label: "Net", isNumber: true },
      ]}
      rows={lines.map((line) => ({
        key: line.id,
        cells: [
          line.description,
          `${formatQuantity(line.quantity)} ${line.unit}`,
          formatMoney(line.unit_price_minor),
          formatPercent(line.tax_rate_bps),
          formatMoney(line.net_minor),
        ],
      }))}
      footer={[
        { label: "Net", value: formatMoney(totals.net_minor) },
        { label: "VAT", value: formatMoney(totals.tax_minor) },
        { label: "Total", value: formatMoney(totals.gross_minor) },
      ]}
    />
  );
}

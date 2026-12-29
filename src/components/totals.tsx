import { formatMoney, lineTotals, parseMoney, parsePercent, type Totals } from "@/lib/money";
import { parseQuantity } from "@/lib/quantity";

type TypedLine = Readonly<{ quantity?: string; unitPrice?: string; taxRate?: string }>;

/** The totals of a line while someone is typing, or null while something is missing. */
export function typedTotals({ quantity = "", unitPrice = "", taxRate = "" }: TypedLine): Totals | null {
  const [parsedQuantity, price, rate] = [parseQuantity(quantity), parseMoney(unitPrice), parsePercent(taxRate)];
  if (parsedQuantity === null || price === null || rate === null) return null;
  return lineTotals(parsedQuantity, price, rate);
}

export function addTotals(all: readonly (Totals | null)[]): Totals {
  return all.reduce<Totals>(
    (sum, item) => ({
      net: sum.net + (item?.net ?? 0),
      tax: sum.tax + (item?.tax ?? 0),
      gross: sum.gross + (item?.gross ?? 0),
    }),
    { net: 0, tax: 0, gross: 0 },
  );
}

export function LineTotal({ totals }: Readonly<{ totals: Totals | null }>) {
  return (
    <p className="text-sm text-muted-foreground">
      Line total with VAT:{" "}
      <span className="font-medium text-foreground tabular-nums">{totals ? formatMoney(totals.gross) : "–"}</span>
    </p>
  );
}

/** Net, VAT and total of everything typed so far. */
export function TotalsSummary({ totals }: Readonly<{ totals: Totals }>) {
  const rows = [
    ["Net", totals.net],
    ["VAT", totals.tax],
    ["Total", totals.gross],
  ] as const;
  return (
    <dl aria-live="polite" className="grid w-full max-w-xs gap-1 justify-self-end">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 last:border-t last:pt-1 last:font-semibold">
          <dt>{label}</dt>
          <dd className="tabular-nums">{formatMoney(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

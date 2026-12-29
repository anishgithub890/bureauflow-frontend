import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { formatMoney, formatPercent } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";

type Mismatch = Schema<"InvoiceMismatch">;
type Line = Schema<"InvoiceLine"> | undefined;

const TOTAL_NAMES: Record<string, string> = {
  stated_net_minor: "The net amount",
  stated_tax_minor: "The VAT",
  stated_gross_minor: "The total",
};

const compare = (expected: string, actual: string, source = "On the order") =>
  `${source}: ${expected}. On the invoice: ${actual}.`;

function describe(mismatch: Mismatch, line: Line): string {
  const { code, field, expected, actual, excess_quantity: excess, excess_net_minor: excessNet } = mismatch;
  const item = line?.description ?? "An item";
  const money = (value: string) => formatMoney(Number(value));
  switch (code) {
    case "quantity_exceeds_receipt": {
      const amount = (value: string) => `${formatQuantity(value)} ${line?.unit ?? ""}`.trim();
      const facts = compare(amount(expected), amount(actual), "Delivered and not invoiced");
      const tooMuch = excess && ` That is ${amount(excess)} too much, ${formatMoney(excessNet ?? 0)} before VAT.`;
      return `${item}: more is invoiced than was delivered. ${facts}${tooMuch ?? ""}`;
    }
    case "price_mismatch":
      return `${item}: the price is different. ${compare(money(expected), money(actual))}`;
    case "tax_mismatch":
      return `${item}: the VAT rate is different. ${compare(formatPercent(Number(expected)), formatPercent(Number(actual)))}`;
    case "unit_mismatch":
      return `${item}: the unit is different. ${compare(expected, actual)}`;
    case "total_mismatch":
      return `${TOTAL_NAMES[field] ?? "An amount"} on the invoice is not the sum of its lines. ${compare(money(expected), money(actual), "The lines add up to")}`;
  }
}

/** The outcome of comparing an invoice with its order and deliveries. */
export function MatchResult({ invoice }: Readonly<{ invoice: Schema<"Invoice"> }>) {
  const { match, state, lines } = invoice;
  if (!match) return <p>The invoice has not been checked yet.</p>;
  const lineOf = (id?: string) => lines.find(({ purchase_order_line_id: orderLineId }) => orderLineId === id);
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4">
      {state === "MATCH_PENDING" && (
        <p className="font-medium">
          This result is out of date, because something changed since. Check the invoice again.
        </p>
      )}
      {match.mismatches.length > 0 ? (
        <ul className="grid list-disc gap-2 pl-5">
          {match.mismatches.map((mismatch) => (
            <li key={`${mismatch.field}-${mismatch.code}`}>
              {describe(mismatch, lineOf(mismatch.purchase_order_line_id))}
            </li>
          ))}
        </ul>
      ) : (
        <p>The invoice matches the order and the deliveries.</p>
      )}
      <p className="text-sm text-muted-foreground">
        Checked by {match.run_by.display_name}, {formatTime(match.run_at)}
      </p>
    </div>
  );
}

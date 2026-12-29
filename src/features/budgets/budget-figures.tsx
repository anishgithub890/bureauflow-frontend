import { cn } from "cn";
import type { Schema } from "@/lib/api-types";
import { formatMoney } from "@/lib/money";

const FIGURES = [
  { key: "available_minor", label: "Available", help: "Free for new requests" },
  { key: "allocated_minor", label: "Allocated", help: "The approved budget" },
  { key: "reserved_minor", label: "Reserved", help: "Requested, not ordered yet" },
  { key: "committed_minor", label: "Committed", help: "Ordered, not invoiced yet" },
  { key: "spent_minor", label: "Spent", help: "On authorized invoices" },
] as const;

/** Where the money of a budget is. Available is what remains after the other three. */
export function BudgetFigures({ figures }: Readonly<{ figures: Schema<"BudgetFigures"> }>) {
  return (
    <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-5">
      {FIGURES.map(({ key, label, help }) => (
        <div key={key} className="grid content-start gap-1 bg-card p-4">
          <dt className="text-sm font-medium">
            {label}
            <span className="block font-normal text-muted-foreground">{help}</span>
          </dt>
          <dd className={cn("tabular-nums", key === "available_minor" && "text-lg font-semibold")}>
            {formatMoney(figures[key])}
          </dd>
        </div>
      ))}
    </dl>
  );
}

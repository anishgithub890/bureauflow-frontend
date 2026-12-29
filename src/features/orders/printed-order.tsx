import { PriceLines } from "@/components/price-lines";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";

type PartyProps = Readonly<{ title: string; name: string; lines: readonly string[] }>;

function Party({ title, name, lines }: PartyProps) {
  return (
    <div className="grid content-start gap-1">
      <h2 className="text-sm text-muted-foreground">{title}</h2>
      <p className="font-semibold">{name}</p>
      {lines.filter(Boolean).map((line) => (
        <p key={line} className="text-sm whitespace-pre-line">
          {line}
        </p>
      ))}
    </div>
  );
}

const labelled = (label: string, value: string) => value && `${label}: ${value}`;

type Props = Readonly<{ order: Schema<"PurchaseOrder">; details: Schema<"PrintedDetails"> }>;

/** The paper version of an order. Names and addresses are the ones from the day it was issued. */
export function PrintedOrder({ order, details: { buyer, supplier } }: Props) {
  return (
    <article className="grid gap-8 rounded-lg border bg-card p-8 print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">Purchase order {order.number}</h1>
        {order.issued_at && <p>{formatDate(order.issued_at)}</p>}
      </header>
      <div className="grid gap-8 sm:grid-cols-3 print:grid-cols-3">
        <Party title="From" name={buyer.name} lines={[buyer.address, labelled("Tax number", buyer.tax_number)]} />
        <Party
          title="To"
          name={supplier.name}
          lines={[
            supplier.contact_name,
            supplier.address,
            supplier.email,
            supplier.phone,
            labelled("Tax number", supplier.tax_number),
          ]}
        />
        <Party
          title="Deliver"
          name={order.delivery_date ? `By ${formatDate(order.delivery_date)}` : "–"}
          lines={[order.delivery_address]}
        />
      </div>
      <PriceLines caption="Ordered lines" lines={order.lines} totals={order} />
      {supplier.payment_terms && (
        <section className="grid gap-1">
          <h2 className="font-semibold">Payment terms</h2>
          <p className="whitespace-pre-line">{supplier.payment_terms}</p>
        </section>
      )}
      {order.notes && (
        <section className="grid gap-1">
          <h2 className="font-semibold">Notes</h2>
          <p className="whitespace-pre-line">{order.notes}</p>
        </section>
      )}
    </article>
  );
}

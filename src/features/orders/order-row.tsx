import { LinkRow } from "@/components/link-list";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { formatMoney } from "@/lib/money";
import { ORDER_STATES } from "@/lib/states";

type Order = Schema<"PurchaseOrderSummary">;

/** An order has no number before it is issued, so it is named after its request. */
export const orderName = ({ number, requisition_number: request }: Pick<Order, "number" | "requisition_number">) =>
  number ?? `Order for ${request}`;

type Props = Readonly<{ slug: string; order: Order; projectName: string }>;

export function OrderRow({ slug, order, projectName }: Props) {
  return (
    <LinkRow
      href={documentPath(slug, "PURCHASE_ORDER", order.id)}
      title={orderName(order)}
      status={<StatusBadge {...ORDER_STATES[order.state]} />}
      description={[
        order.supplier.name,
        projectName,
        order.delivery_date && `delivery by ${formatDate(order.delivery_date)}`,
      ]
        .filter(Boolean)
        .join(" · ")}
      amount={formatMoney(order.gross_minor)}
    />
  );
}

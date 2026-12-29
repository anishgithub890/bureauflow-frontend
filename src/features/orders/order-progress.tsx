import { DataTable } from "@/components/data-table";
import type { Schema } from "@/lib/api-types";
import { formatQuantity, remaining } from "@/lib/quantity";

/** For each ordered item: how much came, how much is missing and how much was invoiced. */
export function OrderProgress({ lines }: Readonly<{ lines: readonly Schema<"PurchaseOrderLine">[] }>) {
  return (
    <DataTable
      caption="Delivered and invoiced"
      columns={[
        { label: "Item" },
        { label: "Ordered", isNumber: true },
        { label: "Delivered", isNumber: true },
        { label: "Still to come", isNumber: true },
        { label: "Invoiced", isNumber: true },
      ]}
      rows={lines.map((line) => {
        const show = (quantity: string) => `${formatQuantity(quantity)} ${line.unit}`;
        return {
          key: line.id,
          cells: [
            line.description,
            show(line.quantity),
            show(line.accepted_quantity),
            show(remaining(line.quantity, line.accepted_quantity, line.short_closed_quantity)),
            show(line.invoiced_quantity),
          ],
        };
      })}
    />
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DataTable } from "@/components/data-table";
import { Details } from "@/components/details";
import { Page, PageSection } from "@/components/page";
import { NextStep } from "@/components/purchase-progress";
import { StatusBadge } from "@/components/status-badge";
import { DeliveryActions } from "@/features/deliveries/delivery-actions";
import { deliveryName } from "@/features/deliveries/delivery-section";
import { orderName } from "@/features/orders/order-row";
import { FilesSection } from "@/features/files/files-section";
import { formatDate, formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { formatQuantity } from "@/lib/quantity";
import { RECEIPT_STATES } from "@/lib/states";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Delivery" };

type Props = PageProps<"/o/[organization]/purchase-orders/[order]/deliveries/[receipt]">;

export default async function DeliveryPage({ params }: Props) {
  const { organization: slug, order: orderId, receipt: receiptId } = await params;
  const { id } = await requireOrganization(slug);
  const [order, receipt, canReceive] = await Promise.all([
    loadForPage((api) => api.loadOrder(id, orderId)),
    loadForPage((api) => api.loadReceipt(id, receiptId)),
    can(id, "receipt.post"),
  ]);
  if (receipt.purchase_order_id !== orderId) notFound();
  const path = documentPath(slug, "PURCHASE_ORDER", orderId);
  const { reversal } = receipt;
  return (
    <Page
      title={deliveryName(receipt)}
      intro={<StatusBadge {...RECEIPT_STATES[receipt.state]} />}
      back={{ href: path, label: orderName(order) }}
      actions={
        canReceive && (
          <DeliveryActions organizationId={id} receipt={receipt} editHref={`${path}/deliveries/${receiptId}/edit`} />
        )
      }
    >
      <NextStep>
        {canReceive &&
          receipt.state === "DRAFT" &&
          "Compare the numbers with the goods, then confirm the delivery. Until then it does not count."}
      </NextStep>
      <Details
        items={[
          { label: "Supplier", value: order.supplier.name },
          { label: "Received on", value: formatDate(receipt.received_on) },
          { label: "Received by", value: receipt.received_by.display_name },
          { label: "Delivery note", value: receipt.delivery_note },
          { label: "Confirmed", value: receipt.posted_at && formatTime(receipt.posted_at) },
          { label: "Remarks", value: receipt.remarks },
          { label: "Reversed by", value: reversal?.reversed_by.display_name },
          { label: "Why it was reversed", value: reversal?.reason },
        ]}
      />
      <PageSection title="What arrived">
        <DataTable
          caption="Delivered items"
          columns={[
            { label: "Item" },
            { label: "Accepted", isNumber: true },
            { label: "Refused", isNumber: true },
            { label: "Why it was refused" },
          ]}
          rows={receipt.lines.map((line) => ({
            key: line.id,
            cells: [
              line.description,
              `${formatQuantity(line.accepted_quantity)} ${line.unit}`,
              `${formatQuantity(line.rejected_quantity)} ${line.unit}`,
              line.rejection_reason || "–",
            ],
          }))}
        />
      </PageSection>
      <FilesSection
        organizationId={id}
        type="GOODS_RECEIPT"
        id={receiptId}
        intro="The delivery note, and photos of refused goods."
        canAdd={canReceive}
      />
    </Page>
  );
}

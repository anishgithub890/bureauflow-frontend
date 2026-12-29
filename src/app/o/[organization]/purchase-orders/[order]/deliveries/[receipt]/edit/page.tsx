import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { DeliveryForm } from "@/features/deliveries/delivery-form";
import { today } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Edit delivery" };

type Props = PageProps<"/o/[organization]/purchase-orders/[order]/deliveries/[receipt]/edit">;

export default async function EditDeliveryPage({ params }: Props) {
  const { organization: slug, order: orderId, receipt: receiptId } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "receipt.post"))) notFound();
  const [order, receipt] = await Promise.all([
    loadForPage((api) => api.loadOrder(id, orderId)),
    loadForPage((api) => api.loadReceipt(id, receiptId)),
  ]);
  if (receipt.state !== "DRAFT" || receipt.purchase_order_id !== orderId) notFound();
  const path = documentPath(slug, "PURCHASE_ORDER", orderId);
  return (
    <Page title="Edit delivery" back={{ href: `${path}/deliveries/${receiptId}`, label: "Delivery" }}>
      <DeliveryForm organizationId={id} orderPath={path} order={order} day={today()} receipt={receipt} />
    </Page>
  );
}

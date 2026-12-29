import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { DeliveryForm } from "@/features/deliveries/delivery-form";
import { orderName } from "@/features/orders/order-row";
import { today } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Record delivery" };

type Props = PageProps<"/o/[organization]/purchase-orders/[order]/deliveries/new">;

export default async function NewDeliveryPage({ params }: Props) {
  const { organization: slug, order: orderId } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "receipt.post"))) notFound();
  const order = await loadForPage((api) => api.loadOrder(id, orderId));
  if (order.state !== "ISSUED" && order.state !== "PARTIALLY_RECEIVED") notFound();
  const path = documentPath(slug, "PURCHASE_ORDER", orderId);
  return (
    <Page
      title="Record delivery"
      intro="Everything that is still expected is filled in already. If all of it came, just save."
      back={{ href: path, label: orderName(order) }}
    >
      <DeliveryForm organizationId={id} orderPath={path} order={order} day={today()} />
    </Page>
  );
}

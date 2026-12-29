import type { Metadata } from "next";
import Link from "next/link";
import { DocumentActivity } from "@/features/activity/document-activity";
import { Details } from "@/components/details";
import { Page, PageSection } from "@/components/page";
import { PriceLines } from "@/components/price-lines";
import { NextStep, PurchaseProgress } from "@/components/purchase-progress";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { ApprovalHistory } from "@/features/approvals/approval-history";
import { DecisionPanel } from "@/features/approvals/decision-panel";
import { DeliverySection } from "@/features/deliveries/delivery-section";
import { InvoiceSection } from "@/features/invoices/invoice-section";
import { OrderActions } from "@/features/orders/order-actions";
import { OrderProgress } from "@/features/orders/order-progress";
import { orderName } from "@/features/orders/order-row";
import { FilesSection } from "@/features/files/files-section";
import { formatDate, formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { canBeInvoiced, orderNextStep, orderStage } from "@/lib/next-step";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { ORDER_STATES } from "@/lib/states";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Purchase order" };

/** The invoices page shows more, in the unlikely case that an order has more. */
const MOST_INVOICES = 50;

export default async function OrderPage({ params }: PageProps<"/o/[organization]/purchase-orders/[order]">) {
  const { organization: slug, order: orderId } = await params;
  const { id } = await requireOrganization(slug);
  const [me, order, names, canManage, canIssue, canReceive, canReadRequest, canReadInvoices, canEnterInvoices] =
    await Promise.all([
      requireMe(),
      loadForPage((api) => api.loadOrder(id, orderId)),
      loadNames(id),
      can(id, "po.manage"),
      can(id, "po.issue"),
      can(id, "receipt.post"),
      can(id, "requisition.read"),
      can(id, "invoice.read"),
      can(id, "invoice.enter"),
    ]);
  const wasIssued = order.issued_at !== undefined;
  const [receipts, invoices] = await Promise.all([
    wasIssued ? loadForPage((api) => api.listReceipts(id, orderId)) : [],
    wasIssued && canReadInvoices
      ? loadForPage((api) => api.listInvoices(id, { purchase_order_id: orderId, limit: MOST_INVOICES }))
      : { items: [] },
  ]);
  const path = organizationPath(slug, "purchase-orders");
  const wasRejected = order.approvals.at(-1)?.state === "REJECTED";
  return (
    <Page
      title={orderName(order)}
      intro={<StatusBadge {...ORDER_STATES[order.state]} />}
      back={{ href: path, label: SECTIONS["purchase-orders"].label }}
      actions={
        <>
          {order.issued_details && (
            <Button asChild variant="outline">
              <Link href={`${path}/${orderId}/print`}>Print</Link>
            </Button>
          )}
          <OrderActions organizationId={id} order={order} canManage={canManage} canIssue={canIssue} />
        </>
      }
    >
      <PurchaseProgress stage={orderStage(order.state)} />
      <NextStep>{orderNextStep(order.state, { canManage, canIssue, canReceive, wasRejected })}</NextStep>
      <DecisionPanel organizationId={id} ownUserId={me.id} tasks={order.approvals} />
      <Details
        items={[
          { label: "Supplier", value: order.supplier.name },
          { label: "Project", value: names.projectOf(order.project_id) },
          {
            label: "Request",
            value: canReadRequest ? (
              <Link
                href={documentPath(slug, "REQUISITION", order.requisition_id)}
                className="text-primary underline underline-offset-4"
              >
                {order.requisition_number}
              </Link>
            ) : (
              order.requisition_number
            ),
          },
          { label: "Delivery date", value: order.delivery_date && formatDate(order.delivery_date) },
          { label: "Delivery address", value: order.delivery_address },
          { label: "Created by", value: order.created_by.display_name },
          {
            label: "Issued",
            value: order.issued_at && `${formatTime(order.issued_at)}, ${order.issued_by?.display_name ?? ""}`,
          },
          { label: "Notes for the supplier", value: order.notes },
        ]}
      />
      <PageSection title="Ordered">
        <PriceLines caption="Ordered lines" lines={order.lines} totals={order} />
      </PageSection>
      {wasIssued && (
        <>
          <PageSection title="Delivered and invoiced">
            <OrderProgress lines={order.lines} />
          </PageSection>
          <DeliverySection
            orderPath={`${path}/${orderId}`}
            receipts={receipts}
            canAdd={canReceive && (order.state === "ISSUED" || order.state === "PARTIALLY_RECEIVED")}
          />
          {canReadInvoices && (
            <InvoiceSection
              slug={slug}
              invoices={invoices.items}
              newHref={
                canEnterInvoices && canBeInvoiced(order.state)
                  ? `${organizationPath(slug, "invoices")}/new?order=${orderId}`
                  : undefined
              }
            />
          )}
        </>
      )}
      {order.approvals.length > 0 && (
        <PageSection title="Approval">
          <ApprovalHistory tasks={order.approvals} />
        </PageSection>
      )}
      <FilesSection
        organizationId={id}
        type="PURCHASE_ORDER"
        id={orderId}
        intro="For example the supplier's confirmation."
        canAdd={canManage}
      />
      <DocumentActivity organizationId={id} kind="purchase-orders" id={orderId} />
    </Page>
  );
}

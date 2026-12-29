import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { InvoiceForm } from "@/features/invoices/invoice-form";
import { orderName } from "@/features/orders/order-row";
import { firstValue } from "@/lib/first-value";
import { formatMoney } from "@/lib/money";
import { canBeInvoiced } from "@/lib/next-step";
import { searchText } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { ORDER_STATES } from "@/lib/states";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Enter invoice" };

type ChooseProps = Readonly<{ organizationId: string; path: string; q?: string; cursor?: string }>;

/** An invoice always belongs to an order, so the order comes first. */
async function ChooseOrder({ organizationId, path, q, cursor }: ChooseProps) {
  const { items, nextCursor } = await loadForPage((api) => api.listOrders(organizationId, { q, cursor }));
  const orders = items.filter(({ state }) => canBeInvoiced(state));
  return (
    <>
      <FilterForm path={path} search={{ label: "Order number or supplier", value: q }} filters={[]} />
      {orders.length > 0 ? (
        <LinkList>
          {orders.map((order) => (
            <LinkRow
              key={order.id}
              href={`${path}?order=${order.id}`}
              title={orderName(order)}
              status={<StatusBadge {...ORDER_STATES[order.state]} />}
              description={order.supplier.name}
              amount={formatMoney(order.gross_minor)}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {q || nextCursor
            ? "No issued order here. Try another number or supplier."
            : "There are no issued orders yet. An invoice can be entered once its order is issued."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ q }} isFirst={!cursor} nextCursor={nextCursor} />
    </>
  );
}

export default async function NewInvoicePage({ params, searchParams }: PageProps<"/o/[organization]/invoices/new">) {
  const { organization: slug } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "invoice.enter"))) notFound();
  const search = await searchParams;
  const orderId = firstValue(search.order);
  const path = organizationPath(slug, "invoices");
  if (!orderId) {
    return (
      <Page
        title="Enter invoice"
        intro="Which order is the invoice for? The order number is usually printed on it."
        back={{ href: path, label: SECTIONS.invoices.label }}
      >
        <ChooseOrder
          organizationId={id}
          path={`${path}/new`}
          q={searchText(search)}
          cursor={firstValue(search.cursor)}
        />
      </Page>
    );
  }
  const order = await loadForPage((api) => api.loadOrder(id, orderId));
  if (!canBeInvoiced(order.state)) notFound();
  return (
    <Page
      title={`Enter invoice of ${order.supplier.name}`}
      intro={`For order ${orderName(order)}. Copy the numbers from the paper; BureauFlow compares them with the order and the deliveries.`}
      back={{ href: `${path}/new`, label: "Choose another order" }}
    >
      <InvoiceForm organizationId={id} path={path} order={order} />
    </Page>
  );
}

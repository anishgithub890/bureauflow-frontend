import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { OrderRow } from "@/features/orders/order-row";
import { firstValue } from "@/lib/first-value";
import { oneOf, searchText } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { ORDER_STATES, stateKeys, stateOptions } from "@/lib/states";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS["purchase-orders"].label };

export default async function OrdersPage({ params, searchParams }: PageProps<"/o/[organization]/purchase-orders">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const q = searchText(search);
  const state = oneOf(search.state, stateKeys(ORDER_STATES));
  const project = firstValue(search.project) || undefined;
  const [{ items, nextCursor }, names, canManage] = await Promise.all([
    loadForPage((api) => api.listOrders(id, { cursor, q, state, project_id: project })),
    loadNames(id),
    can(id, "po.manage"),
  ]);
  const path = organizationPath(slug, "purchase-orders");
  return (
    <Page title={SECTIONS["purchase-orders"].label} intro={SECTIONS["purchase-orders"].description}>
      <FilterForm
        path={path}
        search={{ label: "Search number or supplier", value: q }}
        filters={[
          { name: "state", label: "Status", value: state, options: stateOptions(ORDER_STATES) },
          { name: "project", label: "Project", value: project, options: names.projectOptions },
        ]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((order) => (
            <OrderRow key={order.id} slug={slug} order={order} projectName={names.projectOf(order.project_id)} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {q || state || project
            ? "Nothing matches. Change the search or clear it."
            : canManage
              ? "There are no orders yet. Open an approved request, select a quotation, then create the order there."
              : "There are no orders yet."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ q, state, project }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

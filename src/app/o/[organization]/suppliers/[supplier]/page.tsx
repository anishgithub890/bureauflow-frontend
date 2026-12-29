import type { Metadata } from "next";
import { Details } from "@/components/details";
import { LinkList } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { OrderRow } from "@/features/orders/order-row";
import { EditSupplier } from "@/features/suppliers/supplier-dialogs";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Supplier" };

async function LatestOrders({
  organizationId,
  slug,
  supplierId,
}: Record<"organizationId" | "slug" | "supplierId", string>) {
  const [{ items }, names] = await Promise.all([
    loadForPage((api) => api.listOrders(organizationId, { supplier_id: supplierId, limit: 10 })),
    loadNames(organizationId),
  ]);
  return (
    <PageSection title="Latest orders">
      {items.length > 0 ? (
        <LinkList>
          {items.map((order) => (
            <OrderRow key={order.id} slug={slug} order={order} projectName={names.projectOf(order.project_id)} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>Nothing has been ordered from this supplier yet.</EmptyState>
      )}
    </PageSection>
  );
}

export default async function SupplierPage({ params }: PageProps<"/o/[organization]/suppliers/[supplier]">) {
  const { organization: slug, supplier: supplierId } = await params;
  const { id } = await requireOrganization(slug);
  const [supplier, canManage, canReadOrders] = await Promise.all([
    loadForPage((api) => api.loadSupplier(id, supplierId)),
    can(id, "supplier.manage"),
    can(id, "po.read"),
  ]);
  return (
    <Page
      title={supplier.name}
      intro={
        <>
          {supplier.code} {!supplier.is_active && <StatusBadge label="Switched off" tone="neutral" />}
        </>
      }
      back={{ href: organizationPath(slug, "suppliers"), label: SECTIONS.suppliers.label }}
      actions={canManage && <EditSupplier organizationId={id} supplier={supplier} />}
    >
      <Details
        items={[
          { label: "Code", value: supplier.code },
          { label: "Contact person", value: supplier.contact_name },
          { label: "Email", value: supplier.email },
          { label: "Phone", value: supplier.phone },
          { label: "Address", value: supplier.address },
          { label: "Tax number", value: supplier.tax_number },
          { label: "Payment terms", value: supplier.payment_terms },
        ]}
      />
      {canReadOrders && <LatestOrders organizationId={id} slug={slug} supplierId={supplierId} />}
    </Page>
  );
}

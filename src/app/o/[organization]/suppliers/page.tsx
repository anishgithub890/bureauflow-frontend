import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { AddSupplier } from "@/features/suppliers/supplier-dialogs";
import { firstValue } from "@/lib/first-value";
import { oneOf, searchText } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.suppliers.label };

export default async function SuppliersPage({ params, searchParams }: PageProps<"/o/[organization]/suppliers">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const q = searchText(search);
  const active = oneOf(search.active, ["true", "false"]);
  const [{ items, nextCursor }, canManage] = await Promise.all([
    loadForPage((api) => api.listSuppliers(id, { cursor, q, is_active: active && active === "true" })),
    can(id, "supplier.manage"),
  ]);
  const path = organizationPath(slug, "suppliers");
  return (
    <Page
      title={SECTIONS.suppliers.label}
      intro={SECTIONS.suppliers.description}
      actions={canManage && <AddSupplier organizationId={id} />}
    >
      <FilterForm
        path={path}
        search={{ label: "Search name or code", value: q }}
        filters={[
          {
            name: "active",
            label: "Status",
            value: active,
            options: [
              { value: "true", label: "In use" },
              { value: "false", label: "Switched off" },
            ],
          },
        ]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((supplier) => (
            <LinkRow
              key={supplier.id}
              href={`${path}/${supplier.id}`}
              title={supplier.name}
              status={!supplier.is_active && <StatusBadge label="Switched off" tone="neutral" />}
              description={[supplier.code, supplier.contact_name].filter(Boolean).join(" · ")}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {q || active
            ? "Nothing matches. Change the search or clear it."
            : canManage
              ? "There are no suppliers yet. Add the first one, so you can enter its quotations."
              : "There are no suppliers yet."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ q, active }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm } from "@/components/filter-form";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { InvoiceRow } from "@/features/invoices/invoice-row";
import { firstValue } from "@/lib/first-value";
import { oneOf, searchText } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { INVOICE_STATES, stateKeys, stateOptions } from "@/lib/states";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.invoices.label };

export default async function InvoicesPage({ params, searchParams }: PageProps<"/o/[organization]/invoices">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const q = searchText(search);
  const state = oneOf(search.state, stateKeys(INVOICE_STATES));
  const project = firstValue(search.project) || undefined;
  const [{ items, nextCursor }, names, canEnter] = await Promise.all([
    loadForPage((api) => api.listInvoices(id, { cursor, q, state, project_id: project })),
    loadNames(id),
    can(id, "invoice.enter"),
  ]);
  const path = organizationPath(slug, "invoices");
  return (
    <Page
      title={SECTIONS.invoices.label}
      intro={SECTIONS.invoices.description}
      actions={
        canEnter && (
          <Button asChild>
            <Link href={`${path}/new`}>Enter invoice</Link>
          </Button>
        )
      }
    >
      <FilterForm
        path={path}
        search={{ label: "Search number or supplier", value: q }}
        filters={[
          { name: "state", label: "Status", value: state, options: stateOptions(INVOICE_STATES) },
          { name: "project", label: "Project", value: project, options: names.projectOptions },
        ]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((invoice) => (
            <InvoiceRow key={invoice.id} slug={slug} invoice={invoice} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {q || state || project ? "Nothing matches. Change the search or clear it." : "There are no invoices yet."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ q, state, project }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

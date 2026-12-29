import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/list";
import { Page } from "@/components/page";
import { QuotationForm } from "@/features/quotations/quotation-form";
import { AddSupplier } from "@/features/suppliers/supplier-dialogs";
import { documentPath } from "@/lib/documents";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Add quotation" };

type Props = PageProps<"/o/[organization]/requisitions/[requisition]/quotations/new">;

export default async function NewQuotationPage({ params }: Props) {
  const { organization: slug, requisition: requisitionId } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "quotation.manage"))) notFound();
  const [requisition, suppliers] = await Promise.all([
    loadForPage((api) => api.loadRequisition(id, requisitionId)),
    loadForPage((api) => api.listActiveSuppliers(id)),
  ]);
  if (requisition.state !== "APPROVED") notFound();
  const path = documentPath(slug, "REQUISITION", requisitionId);
  return (
    <Page
      title="Add quotation"
      intro="Copy the prices from the supplier's offer. Is the supplier missing from the list? Add it here first."
      back={{ href: path, label: requisition.number ?? "Request" }}
      actions={<AddSupplier organizationId={id} />}
    >
      {suppliers.length > 0 ? (
        <QuotationForm
          organizationId={id}
          requisitionId={requisitionId}
          path={`${path}/quotations`}
          requestedLines={requisition.lines}
          suppliers={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        />
      ) : (
        <EmptyState>There are no suppliers yet. Add the first one with the button above.</EmptyState>
      )}
    </Page>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { QuotationForm } from "@/features/quotations/quotation-form";
import { documentPath } from "@/lib/documents";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Edit quotation" };

type Props = PageProps<"/o/[organization]/requisitions/[requisition]/quotations/[quotation]/edit">;

export default async function EditQuotationPage({ params }: Props) {
  const { organization: slug, requisition: requisitionId, quotation: quotationId } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "quotation.manage"))) notFound();
  const [requisition, quotation, suppliers] = await Promise.all([
    loadForPage((api) => api.loadRequisition(id, requisitionId)),
    loadForPage((api) => api.loadQuotation(id, quotationId)),
    loadForPage((api) => api.listActiveSuppliers(id)),
  ]);
  if (quotation.state !== "DRAFT" || quotation.requisition_id !== requisitionId) notFound();
  const path = `${documentPath(slug, "REQUISITION", requisitionId)}/quotations`;
  return (
    <Page title="Edit quotation" back={{ href: `${path}/${quotationId}`, label: quotation.supplier.name }}>
      <QuotationForm
        organizationId={id}
        requisitionId={requisitionId}
        path={path}
        requestedLines={requisition.lines}
        suppliers={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        quotation={quotation}
      />
    </Page>
  );
}

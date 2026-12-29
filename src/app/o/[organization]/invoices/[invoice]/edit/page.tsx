import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { InvoiceForm } from "@/features/invoices/invoice-form";
import { organizationPath } from "@/lib/sections";
import { can, loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Correct invoice" };

const EDITABLE = ["DRAFT", "MATCH_PENDING", "MATCHED", "EXCEPTION"];

export default async function EditInvoicePage({ params }: PageProps<"/o/[organization]/invoices/[invoice]/edit">) {
  const { organization: slug, invoice: invoiceId } = await params;
  const { id } = await requireOrganization(slug);
  if (!(await can(id, "invoice.enter"))) notFound();
  const [me, invoice] = await Promise.all([requireMe(), loadForPage((api) => api.loadInvoice(id, invoiceId))]);
  if (!EDITABLE.includes(invoice.state) || invoice.entered_by.id !== me.id) notFound();
  const order = await loadForPage((api) => api.loadOrder(id, invoice.purchase_order_id));
  const path = organizationPath(slug, "invoices");
  return (
    <Page title="Correct invoice" back={{ href: `${path}/${invoiceId}`, label: invoice.supplier_number }}>
      <InvoiceForm organizationId={id} path={path} order={order} invoice={invoice} />
    </Page>
  );
}

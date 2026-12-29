import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Details } from "@/components/details";
import { Page, PageSection } from "@/components/page";
import { PriceLines } from "@/components/price-lines";
import { NextStep } from "@/components/purchase-progress";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { CreateOrder } from "@/features/orders/order-actions";
import { RecordQuotation, SelectQuotation } from "@/features/quotations/quotation-actions";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { organizationPath } from "@/lib/sections";
import { QUOTATION_STATES } from "@/lib/states";
import { loadBuying } from "@/server/buying";
import { loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Quotation" };

const NEXT_STEPS: Record<Schema<"QuotationState">, string> = {
  DRAFT: "Enter every price, then finish the entry. Only finished quotations can be compared and selected.",
  RECORDED: "Go back to the request to compare all offers, or select this one now.",
  SELECTED: "Create the order from this quotation.",
  NOT_SELECTED: "Another offer is selected. You can still change to this one.",
};

type Props = PageProps<"/o/[organization]/requisitions/[requisition]/quotations/[quotation]">;

export default async function QuotationPage({ params }: Props) {
  const { organization: slug, requisition: requisitionId, quotation: quotationId } = await params;
  const { id } = await requireOrganization(slug);
  const [requisition, quotation] = await Promise.all([
    loadForPage((api) => api.loadRequisition(id, requisitionId)),
    loadForPage((api) => api.loadQuotation(id, quotationId)),
  ]);
  if (quotation.requisition_id !== requisitionId) notFound();
  const { order, canBuy } = await loadBuying(id, requisition);
  const canAct = canBuy && !order && requisition.state === "APPROVED";
  const path = documentPath(slug, "REQUISITION", requisitionId);
  const { selection, state } = quotation;
  return (
    <Page
      title={quotation.supplier.name}
      intro={<StatusBadge {...QUOTATION_STATES[state]} />}
      back={{ href: path, label: requisition.number ?? "Request" }}
      actions={
        canAct && (
          <>
            {state === "DRAFT" && (
              <>
                <Button asChild variant="outline">
                  <Link href={`${path}/quotations/${quotationId}/edit`}>Edit</Link>
                </Button>
                <RecordQuotation organizationId={id} quotation={quotation} />
              </>
            )}
            {(state === "RECORDED" || state === "NOT_SELECTED") && (
              <SelectQuotation organizationId={id} quotation={quotation} />
            )}
            {state === "SELECTED" && (
              <CreateOrder
                organizationId={id}
                quotationId={quotationId}
                path={organizationPath(slug, "purchase-orders")}
              />
            )}
          </>
        )
      }
    >
      <NextStep>{canAct && NEXT_STEPS[state]}</NextStep>
      <Details
        items={[
          { label: "Supplier's number", value: quotation.reference },
          { label: "Valid until", value: quotation.valid_until && formatDate(quotation.valid_until) },
          { label: "Delivery date", value: quotation.delivery_date && formatDate(quotation.delivery_date) },
          { label: "Entered by", value: quotation.created_by.display_name },
          { label: "Selected by", value: selection?.selected_by.display_name },
          { label: "Why it was selected", value: selection?.reason },
          { label: "Terms", value: quotation.terms },
        ]}
      />
      <PageSection title="Prices">
        <PriceLines caption="Quoted lines" lines={quotation.lines} totals={quotation} />
      </PageSection>
    </Page>
  );
}

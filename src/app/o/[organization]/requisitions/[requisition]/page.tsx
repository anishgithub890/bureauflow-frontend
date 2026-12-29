import type { Metadata } from "next";
import Link from "next/link";
import { DocumentActivity } from "@/features/activity/document-activity";
import { Details } from "@/components/details";
import { LinkList } from "@/components/link-list";
import { Page, PageSection } from "@/components/page";
import { PriceLines } from "@/components/price-lines";
import { NextStep, PurchaseProgress } from "@/components/purchase-progress";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { ApprovalHistory } from "@/features/approvals/approval-history";
import { DecisionPanel } from "@/features/approvals/decision-panel";
import { CreateOrder } from "@/features/orders/order-actions";
import { OrderRow } from "@/features/orders/order-row";
import { QuotationSection } from "@/features/quotations/quotation-section";
import { CancelRequisition, SubmitRequisition } from "@/features/requisitions/requisition-actions";
import { FilesSection } from "@/features/files/files-section";
import type { Schema } from "@/lib/api-types";
import { formatDate, formatTime } from "@/lib/dates";
import { requisitionNextStep, requisitionStage } from "@/lib/next-step";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { REQUISITION_STATES } from "@/lib/states";
import { loadBuying } from "@/server/buying";
import { loadNames } from "@/server/names";
import { loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Request" };

const CANCELLABLE: readonly Schema<"RequisitionState">[] = ["DRAFT", "IN_REVIEW", "APPROVED"];

type ActionProps = Readonly<{ organizationId: string; path: string; requisition: Schema<"Requisition"> }>;

function OwnerActions({ organizationId, path, requisition }: ActionProps) {
  const isDraft = requisition.state === "DRAFT";
  return (
    <>
      {CANCELLABLE.includes(requisition.state) && (
        <CancelRequisition organizationId={organizationId} id={requisition.id} />
      )}
      {isDraft && (
        <>
          <Button asChild variant="outline">
            <Link href={`${path}/${requisition.id}/edit`}>Edit</Link>
          </Button>
          <SubmitRequisition organizationId={organizationId} requisition={requisition} />
        </>
      )}
    </>
  );
}

type Props = PageProps<"/o/[organization]/requisitions/[requisition]">;

export default async function RequisitionPage({ params }: Props) {
  const { organization: slug, requisition: requisitionId } = await params;
  const { id } = await requireOrganization(slug);
  const [me, requisition, names] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.loadRequisition(id, requisitionId)),
    loadNames(id),
  ]);
  const path = organizationPath(slug, "requisitions");
  const isOwner = requisition.requester.id === me.id;
  const { quotations, order, canBuy, canReadQuotations } = await loadBuying(id, requisition);
  const selected = quotations.find((quotation) => quotation.state === "SELECTED");
  const canCreateOrder = canBuy && !order && requisition.state === "APPROVED";
  const nextStep = requisitionNextStep(requisition.state, {
    isOwner,
    canBuy,
    finishedQuotations: quotations.filter(({ state }) => state !== "DRAFT").length,
    hasSelection: Boolean(selected),
    hasOrder: Boolean(order),
  });
  const sites = requisition.site_id ? await loadForPage((api) => api.listSites(id, requisition.project_id)) : [];
  return (
    <Page
      title={requisition.number ?? "Draft request"}
      intro={<StatusBadge {...REQUISITION_STATES[requisition.state]} />}
      back={{ href: path, label: SECTIONS.requisitions.label }}
      actions={
        <>
          {isOwner && !order && <OwnerActions organizationId={id} path={path} requisition={requisition} />}
          {canCreateOrder && selected && (
            <CreateOrder
              organizationId={id}
              quotationId={selected.id}
              path={organizationPath(slug, "purchase-orders")}
            />
          )}
        </>
      }
    >
      <PurchaseProgress stage={requisitionStage(requisition.state)} />
      <NextStep>{nextStep}</NextStep>
      <DecisionPanel organizationId={id} ownUserId={me.id} tasks={requisition.approvals} />
      <Details
        items={[
          { label: "Project", value: names.projectOf(requisition.project_id) },
          { label: "Site", value: sites.find((site) => site.id === requisition.site_id)?.name },
          { label: "Cost category", value: names.categoryOf(requisition.cost_category_id) },
          { label: "Requested by", value: requisition.requester.display_name },
          { label: "Needed by", value: formatDate(requisition.required_date) },
          { label: "Submitted", value: requisition.submitted_at && formatTime(requisition.submitted_at) },
          { label: "Why it is needed", value: requisition.justification },
        ]}
      />
      <PageSection title="What to buy" intro="Estimated prices.">
        <PriceLines caption="Requested lines" lines={requisition.lines} totals={requisition} />
      </PageSection>
      {order && (
        <PageSection title="Order">
          <LinkList>
            <OrderRow slug={slug} order={order} projectName={names.projectOf(order.project_id)} />
          </LinkList>
        </PageSection>
      )}
      {canReadQuotations && (
        <QuotationSection
          path={`${path}/${requisitionId}/quotations`}
          requestedLines={requisition.lines}
          quotations={quotations}
          canAdd={canCreateOrder}
        />
      )}
      {requisition.approvals.length > 0 && (
        <PageSection title="Approval">
          <ApprovalHistory tasks={requisition.approvals} />
        </PageSection>
      )}
      <FilesSection
        organizationId={id}
        type="REQUISITION"
        id={requisitionId}
        intro="Drawings, photos or anything else that explains the request."
        canAdd={isOwner}
      />
      <DocumentActivity organizationId={id} kind="requisitions" id={requisitionId} />
    </Page>
  );
}

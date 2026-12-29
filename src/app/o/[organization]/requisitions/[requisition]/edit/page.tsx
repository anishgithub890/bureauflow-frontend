import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { RequisitionForm } from "@/features/requisitions/requisition-form";
import { organizationPath } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Edit request" };

type Props = PageProps<"/o/[organization]/requisitions/[requisition]/edit">;

export default async function EditRequisitionPage({ params }: Props) {
  const { organization: slug, requisition: requisitionId } = await params;
  const { id } = await requireOrganization(slug);
  const [me, requisition, { activeProjects, activeCategories }] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.loadRequisition(id, requisitionId)),
    loadNames(id),
  ]);
  if (requisition.state !== "DRAFT" || requisition.requester.id !== me.id) notFound();
  const path = organizationPath(slug, "requisitions");
  return (
    <Page title="Edit request" back={{ href: `${path}/${requisitionId}`, label: "Request" }}>
      <RequisitionForm
        organizationId={id}
        path={path}
        projects={activeProjects}
        categories={activeCategories}
        requisition={requisition}
      />
    </Page>
  );
}

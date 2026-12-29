import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/list";
import { Page } from "@/components/page";
import { RequisitionForm } from "@/features/requisitions/requisition-form";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { can, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "New request" };

export default async function NewRequisitionPage({ params }: PageProps<"/o/[organization]/requisitions/new">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const [canCreate, { activeProjects, activeCategories }] = await Promise.all([
    can(id, "requisition.create"),
    loadNames(id),
  ]);
  if (!canCreate) notFound();
  const path = organizationPath(slug, "requisitions");
  return (
    <Page
      title="New request"
      intro="Describe what you need. You can check it once more before you submit it."
      back={{ href: path, label: SECTIONS.requisitions.label }}
    >
      {activeProjects.length > 0 ? (
        <RequisitionForm organizationId={id} path={path} projects={activeProjects} categories={activeCategories} />
      ) : (
        <EmptyState>You are not assigned to an active project yet. Ask an administrator to add you to one.</EmptyState>
      )}
    </Page>
  );
}

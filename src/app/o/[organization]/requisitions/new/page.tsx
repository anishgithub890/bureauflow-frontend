import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/list";
import { Page } from "@/components/page";
import { RequisitionForm } from "@/features/requisitions/requisition-form";
import { missingSetup } from "@/lib/missing-setup";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { can, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "New request" };

export default async function NewRequisitionPage({ params }: PageProps<"/o/[organization]/requisitions/new">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const [canCreate, names] = await Promise.all([can(id, "requisition.create"), loadNames(id)]);
  if (!canCreate) notFound();
  const { activeProjects, activeCategories } = names;
  const missing = missingSetup(names);
  const path = organizationPath(slug, "requisitions");
  return (
    <Page
      title="New request"
      intro="Describe what you need. You can check it once more before you submit it."
      back={{ href: path, label: SECTIONS.requisitions.label }}
    >
      {missing ? (
        <EmptyState>{missing}</EmptyState>
      ) : (
        <RequisitionForm organizationId={id} path={path} projects={activeProjects} categories={activeCategories} />
      )}
    </Page>
  );
}

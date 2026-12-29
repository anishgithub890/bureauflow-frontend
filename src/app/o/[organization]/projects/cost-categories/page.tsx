import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListRow } from "@/components/list";
import { Page } from "@/components/page";
import { AddCategory, EditCategory } from "@/features/projects/category-dialogs";
import { organizationPath } from "@/lib/sections";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Cost categories" };

export default async function CostCategoriesPage({ params }: PageProps<"/o/[organization]/projects/cost-categories">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const [categories, canManage] = await Promise.all([
    loadForPage((api) => api.listCostCategories(id)),
    can(id, "project.manage"),
  ]);
  return (
    <Page
      title="Cost categories"
      intro="Kinds of spending, shared by all projects. Each project has one budget per category."
      back={{ href: organizationPath(slug, "projects"), label: "Projects" }}
      actions={canManage && <AddCategory organizationId={id} />}
    >
      {categories.length > 0 ? (
        <LinkList>
          {categories.map((category) => (
            <ListRow
              key={category.id}
              title={category.name}
              description={category.is_active ? undefined : "Not for new requests"}
              actions={canManage && <EditCategory organizationId={id} category={category} />}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>There are no cost categories yet.</EmptyState>
      )}
    </Page>
  );
}

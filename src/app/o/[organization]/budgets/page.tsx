import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { AddBudget } from "@/features/budgets/budget-dialogs";
import { firstValue } from "@/lib/first-value";
import { missingSetup } from "@/lib/missing-setup";
import { formatMoney } from "@/lib/money";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.budgets.label };

export default async function BudgetsPage({ params, searchParams }: PageProps<"/o/[organization]/budgets">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const projectId = firstValue(search.project) || undefined;
  const [{ items, nextCursor }, names, canCreate] = await Promise.all([
    loadForPage((api) => api.listBudgets(id, { cursor, project_id: projectId })),
    loadNames(id),
    can(id, "budget.create"),
  ]);
  const missing = canCreate ? missingSetup(names) : undefined;
  const path = organizationPath(slug, "budgets");
  return (
    <Page
      title={SECTIONS.budgets.label}
      intro={SECTIONS.budgets.description}
      actions={
        canCreate &&
        !missing && (
          <AddBudget
            organizationId={id}
            path={path}
            projects={names.activeProjects}
            categories={names.activeCategories}
          />
        )
      }
    >
      <FilterForm
        path={path}
        filters={[{ name: "project", label: "Project", value: projectId, options: names.projectOptions }]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((budget) => (
            <LinkRow
              key={budget.id}
              href={`${path}/${budget.id}`}
              title={`${names.projectOf(budget.project_id)}, ${names.categoryOf(budget.cost_category_id)}`}
              description={`Available: ${formatMoney(budget.available_minor)} of ${formatMoney(budget.allocated_minor)}`}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {missing
            ? missing
            : canCreate
              ? "There are no budgets here yet. Add one for each cost category a project may spend on."
              : "There are no budgets here yet. A finance approver can add them."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ project: projectId }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

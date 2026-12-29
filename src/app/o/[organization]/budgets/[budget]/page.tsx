import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState, ListPages } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { AdjustmentList } from "@/features/budgets/adjustment-list";
import { ProposeAdjustment } from "@/features/budgets/budget-dialogs";
import { BudgetFigures } from "@/features/budgets/budget-figures";
import { MovementTable } from "@/features/budgets/movement-table";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Budget" };

type Props = PageProps<"/o/[organization]/budgets/[budget]">;

export default async function BudgetPage({ params, searchParams }: Props) {
  const { organization: slug, budget: budgetId } = await params;
  const { id } = await requireOrganization(slug);
  const cursor = firstValue((await searchParams).cursor);
  const [me, budget, names, adjustments, movements, canAdjust, canApprove] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.findBudget(id, budgetId)),
    loadNames(id),
    loadForPage((api) => api.listBudgetAdjustments(id, budgetId)),
    loadForPage((api) => api.listBudgetMovements(id, budgetId, cursor)),
    can(id, "budget.adjust"),
    can(id, "budget.approve"),
  ]);
  if (!budget) notFound();
  const path = organizationPath(slug, "budgets");
  return (
    <Page
      title={names.projectOf(budget.project_id)}
      intro={`Budget for ${names.categoryOf(budget.cost_category_id)}`}
      back={{ href: path, label: SECTIONS.budgets.label }}
      actions={canAdjust && <ProposeAdjustment organizationId={id} budgetId={budgetId} />}
    >
      <BudgetFigures figures={budget} />
      <PageSection title="Changes" intro="One person proposes a change and another approves it. Shows the latest 25.">
        <AdjustmentList organizationId={id} ownUserId={me.id} canApprove={canApprove} adjustments={adjustments.items} />
      </PageSection>
      <PageSection title="Movements" intro="Everything that changed the figures above.">
        {movements.items.length > 0 ? (
          <MovementTable movements={movements.items} />
        ) : (
          <EmptyState>Nothing has moved yet.</EmptyState>
        )}
        <ListPages path={`${path}/${budgetId}`} isFirst={!cursor} nextCursor={movements.nextCursor} />
      </PageSection>
    </Page>
  );
}

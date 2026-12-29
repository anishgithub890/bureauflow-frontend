import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { TaskRow } from "@/features/approvals/task-row";
import { firstValue } from "@/lib/first-value";
import { oneOf } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { stateKeys, stateOptions, TASK_STATES } from "@/lib/states";
import { loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.approvals.label };

export default async function ApprovalsPage({ params, searchParams }: PageProps<"/o/[organization]/approvals">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const state = oneOf(search.state, stateKeys(TASK_STATES)) ?? "PENDING";
  const { items, nextCursor } = await loadForPage((api) => api.listApprovalTasks(id, { cursor, state }));
  const path = organizationPath(slug, "approvals");
  return (
    <Page title={SECTIONS.approvals.label} intro="Open a document to read it, then approve or reject it there.">
      <FilterForm
        path={path}
        filters={[
          { name: "state", label: "Status", value: state, options: stateOptions(TASK_STATES), isRequired: true },
        ]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((task) => (
            <TaskRow key={task.id} slug={slug} task={task} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>{state === "PENDING" ? "Nothing is waiting for you." : "There is nothing here."}</EmptyState>
      )}
      <ListPages path={path} query={{ state }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

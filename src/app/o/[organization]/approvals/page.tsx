import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { firstValue } from "@/lib/first-value";
import { formatMoney } from "@/lib/money";
import { oneOf } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { stateKeys, stateOptions, TASK_STATES } from "@/lib/states";
import { loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.approvals.label };

/** An order has no number before it is issued, so it is named after its requisition. */
const nameOf = ({ subject_type: type, subject_number: number, requisition_number: request }: Schema<"ApprovalTask">) =>
  type === "REQUISITION" ? `Request ${request ?? number ?? ""}` : `Order ${number ?? `for ${request ?? "a request"}`}`;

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
            <LinkRow
              key={task.id}
              href={documentPath(slug, task.subject_type, task.subject_id)}
              title={nameOf(task)}
              status={<StatusBadge {...TASK_STATES[task.state]} />}
              description={`${task.step_name} · since ${formatTime(task.created_at)}`}
              amount={task.gross_minor === undefined ? undefined : formatMoney(task.gross_minor)}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>{state === "PENDING" ? "Nothing is waiting for you." : "There is nothing here."}</EmptyState>
      )}
      <ListPages path={path} query={{ state }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

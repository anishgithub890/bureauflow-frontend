import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { firstValue } from "@/lib/first-value";
import { formatMoney } from "@/lib/money";
import { oneOf, searchText } from "@/lib/query";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { REQUISITION_STATES, stateKeys, stateOptions } from "@/lib/states";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.requisitions.label };

type Props = PageProps<"/o/[organization]/requisitions">;

export default async function RequisitionsPage({ params, searchParams }: Props) {
  const { id, slug } = await requireOrganization((await params).organization);
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const q = searchText(search);
  const state = oneOf(search.state, stateKeys(REQUISITION_STATES));
  const project = firstValue(search.project) || undefined;
  const [{ items, nextCursor }, names, canCreate] = await Promise.all([
    loadForPage((api) => api.listRequisitions(id, { cursor, q, state, project_id: project })),
    loadNames(id),
    can(id, "requisition.create"),
  ]);
  const path = organizationPath(slug, "requisitions");
  const isFiltered = Boolean(q ?? state ?? project);
  return (
    <Page
      title={SECTIONS.requisitions.label}
      intro={SECTIONS.requisitions.description}
      actions={
        canCreate && (
          <Button asChild>
            <Link href={`${path}/new`}>New request</Link>
          </Button>
        )
      }
    >
      <FilterForm
        path={path}
        search={{ label: "Search number or reason", value: q }}
        filters={[
          { name: "state", label: "Status", value: state, options: stateOptions(REQUISITION_STATES) },
          { name: "project", label: "Project", value: project, options: names.projectOptions },
        ]}
      />
      {items.length > 0 ? (
        <LinkList>
          {items.map((item) => (
            <LinkRow
              key={item.id}
              href={`${path}/${item.id}`}
              title={item.number ?? "Draft request"}
              status={<StatusBadge {...REQUISITION_STATES[item.state]} />}
              description={[
                names.projectOf(item.project_id),
                names.categoryOf(item.cost_category_id),
                item.requester.display_name,
                `needed by ${formatDate(item.required_date)}`,
              ].join(" · ")}
              amount={formatMoney(item.gross_minor)}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {isFiltered
            ? "Nothing matches. Change the search or clear it."
            : canCreate
              ? "There are no requests yet. Start one to get something bought."
              : "There are no requests yet."}
        </EmptyState>
      )}
      <ListPages path={path} query={{ q, state, project }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

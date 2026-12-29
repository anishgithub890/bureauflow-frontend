import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { AuditTable } from "@/features/activity/audit-table";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadForPage, requireOrganization, requireSection } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS["audit-log"].label };

export default async function AuditLogPage({ params, searchParams }: PageProps<"/o/[organization]/audit-log">) {
  const { id, slug } = await requireOrganization((await params).organization);
  await requireSection(id, "audit-log");
  const search = await searchParams;
  const cursor = firstValue(search.cursor);
  const entity = firstValue(search.entity) || undefined;
  const { items, nextCursor } = await loadForPage((api) => api.listAuditLogs(id, { cursor, entity_id: entity }));
  const path = organizationPath(slug, "audit-log");
  return (
    <Page
      title={SECTIONS["audit-log"].label}
      intro={entity ? "Changes of one record." : SECTIONS["audit-log"].description}
      actions={
        entity && (
          <Button asChild variant="outline">
            <Link href={path}>Show everything</Link>
          </Button>
        )
      }
    >
      {items.length > 0 ? (
        <AuditTable path={path} entries={items} />
      ) : (
        <EmptyState>Nothing is recorded here.</EmptyState>
      )}
      <ListPages path={path} query={{ entity }} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

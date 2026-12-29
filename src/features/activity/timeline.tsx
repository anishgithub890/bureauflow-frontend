"use client";

import { describeEntry } from "@/lib/actions";
import type { Schema } from "@/lib/api-types";
import { browserApi, inOrganization, pageOf } from "@/lib/browser-api";
import { formatTime } from "@/lib/dates";
import type { DocumentKind } from "@/lib/documents";
import { ActivityList } from "./activity-list";

type Props = Readonly<{
  organizationId: string;
  kind: DocumentKind;
  id: string;
  items: readonly Schema<"TimelineEntry">[];
  nextCursor: string | null;
}>;

/** Everything that happened to a document, newest first. */
export function Timeline({ organizationId, kind, id, items, nextCursor }: Props) {
  const load = async (cursor: string) => {
    const params = { ...inOrganization(organizationId), path: { id }, query: { cursor } };
    return pageOf(browserApi().GET(`/${kind}/{id}/timeline`, { params }));
  };
  return (
    <ActivityList
      label="History"
      olderLabel="Show older entries"
      emptyText="Nothing has happened yet."
      items={items}
      nextCursor={nextCursor}
      load={load}
    >
      {(entry) => (
        <>
          <p className="break-words">{describeEntry(entry)}</p>
          <p className="text-sm text-muted-foreground">
            {entry.actor?.display_name ?? "BureauFlow"}, {formatTime(entry.created_at)}
          </p>
        </>
      )}
    </ActivityList>
  );
}

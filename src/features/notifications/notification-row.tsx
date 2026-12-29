"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LinkRow } from "@/components/link-list";
import { ProblemAlert } from "@/components/problem-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { useSave } from "@/lib/use-save";
import { unreadKey } from "./notification-bell";

type RowProps = Readonly<{ organizationId: string; slug: string; notification: Schema<"Notification"> }>;

/** Opens the document of a notification. If marking it as read fails, it simply stays new. */
export function NotificationRow({ organizationId, slug, notification }: RowProps) {
  const client = useQueryClient();
  const { id, title, subject_type: type, subject_id: documentId, read_at: readAt, created_at } = notification;
  const read = useMutation({
    mutationFn: () => {
      const params = { ...inOrganization(organizationId), path: { id } };
      return dataOf(browserApi().POST("/notifications/{id}/read", { params }));
    },
    onSuccess: () => client.invalidateQueries({ queryKey: unreadKey(organizationId) }),
  });
  return (
    <LinkRow
      href={documentPath(slug, type, documentId)}
      title={title}
      status={!readAt && <StatusBadge label="New" tone="active" />}
      description={formatTime(created_at)}
      onOpen={readAt ? undefined : () => read.mutate()}
    />
  );
}

export function MarkAllRead({ organizationId }: Readonly<{ organizationId: string }>) {
  const client = useQueryClient();
  const change = useSave(
    () => dataOf(browserApi().POST("/notifications/read-all", { params: inOrganization(organizationId) })),
    () => void client.invalidateQueries({ queryKey: unreadKey(organizationId) }),
  );
  return (
    <>
      <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate(undefined)}>
        {change.isPending ? "Saving…" : "Mark all as read"}
      </Button>
      <ProblemAlert error={change.error} />
    </>
  );
}

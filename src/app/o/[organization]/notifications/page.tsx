import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { MarkAllRead, NotificationRow } from "@/features/notifications/notification-row";
import { firstValue } from "@/lib/first-value";
import { loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({
  params,
  searchParams,
}: PageProps<"/o/[organization]/notifications">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const cursor = firstValue((await searchParams).cursor);
  const { items, nextCursor, unreadCount } = await loadForPage((api) => api.listNotifications(id, cursor));
  return (
    <Page
      title="Notifications"
      intro="Open one to go to its document."
      actions={unreadCount > 0 && <MarkAllRead organizationId={id} />}
    >
      {items.length > 0 ? (
        <LinkList>
          {items.map((notification) => (
            <NotificationRow key={notification.id} organizationId={id} slug={slug} notification={notification} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>There is nothing new for you.</EmptyState>
      )}
      <ListPages path={`/o/${slug}/notifications`} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

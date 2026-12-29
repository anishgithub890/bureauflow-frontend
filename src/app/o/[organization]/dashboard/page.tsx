import type { Metadata } from "next";
import Link from "next/link";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { Button } from "@/components/ui/button";
import { TaskRow } from "@/features/approvals/task-row";
import { DashboardFigures } from "@/features/dashboard/dashboard-figures";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { can, loadForPage, loadVisibleSections, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Dashboard" };

const MOST_TASKS = 5;

async function WaitingForYou({ organizationId, slug }: Readonly<{ organizationId: string; slug: string }>) {
  const { items, nextCursor } = await loadForPage((api) =>
    api.listApprovalTasks(organizationId, { state: "PENDING", limit: MOST_TASKS }),
  );
  return (
    <PageSection
      title="Waiting for your decision"
      actions={
        nextCursor && (
          <Button asChild variant="outline">
            <Link href={organizationPath(slug, "approvals")}>Show all</Link>
          </Button>
        )
      }
    >
      {items.length > 0 ? (
        <LinkList>
          {items.map((task) => (
            <TaskRow key={task.id} slug={slug} task={task} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>Nothing is waiting for you.</EmptyState>
      )}
    </PageSection>
  );
}

export default async function DashboardPage({ params }: PageProps<"/o/[organization]/dashboard">) {
  const { id, name, slug } = await requireOrganization((await params).organization);
  const sections = await loadVisibleSections(id);
  if (sections.length === 0) {
    return (
      <Page
        title={name}
        intro="Your roles do not give you access to anything yet. Ask an administrator of this organization for help."
      />
    );
  }
  const [figures, canRequest] = await Promise.all([
    loadForPage((api) => api.loadDashboard(id)),
    can(id, "requisition.create"),
  ]);
  const hasFigures = Object.values(figures).some(Boolean);
  return (
    <Page
      title={name}
      intro={hasFigures ? "What is going on, and what waits for you." : "Choose where you want to work."}
      actions={
        canRequest && (
          <Button asChild>
            <Link href={`${organizationPath(slug, "requisitions")}/new`}>New request</Link>
          </Button>
        )
      }
    >
      {sections.includes("approvals") && <WaitingForYou organizationId={id} slug={slug} />}
      {hasFigures ? (
        <DashboardFigures slug={slug} figures={figures} />
      ) : (
        <LinkList>
          {sections.map((section) => (
            <LinkRow
              key={section}
              href={organizationPath(slug, section)}
              title={SECTIONS[section].label}
              description={SECTIONS[section].description}
            />
          ))}
        </LinkList>
      )}
    </Page>
  );
}

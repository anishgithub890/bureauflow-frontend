import type { Metadata } from "next";
import Link from "next/link";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { AddProject } from "@/features/projects/project-dialogs";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { can, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.projects.label };

export default async function ProjectsPage({ params, searchParams }: PageProps<"/o/[organization]/projects">) {
  const { id, slug } = await requireOrganization((await params).organization);
  const cursor = firstValue((await searchParams).cursor);
  const [{ items, nextCursor }, canManage] = await Promise.all([
    loadForPage((api) => api.listProjects(id, cursor)),
    can(id, "project.manage"),
  ]);
  const path = organizationPath(slug, "projects");
  return (
    <Page
      title={SECTIONS.projects.label}
      intro={SECTIONS.projects.description}
      actions={
        <>
          <Button asChild variant="outline">
            <Link href={`${path}/cost-categories`}>Cost categories</Link>
          </Button>
          {canManage && <AddProject organizationId={id} />}
        </>
      }
    >
      {items.length > 0 ? (
        <LinkList>
          {items.map((project) => (
            <LinkRow
              key={project.id}
              href={`${path}/${project.id}`}
              title={project.name}
              description={project.status === "ARCHIVED" ? `${project.code}, archived` : project.code}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>
          {canManage
            ? "There are no projects yet. Add the first one to start requesting purchases."
            : "You are not assigned to a project yet. Ask an administrator to add you."}
        </EmptyState>
      )}
      <ListPages path={path} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

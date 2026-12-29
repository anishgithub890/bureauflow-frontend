import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListRow } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { AssignPeople } from "@/features/projects/assign-people";
import { ArchiveProject, RenameProject } from "@/features/projects/project-dialogs";
import { AddSite, EditSite } from "@/features/projects/site-dialogs";
import { organizationPath } from "@/lib/sections";
import { can, loadForPage, requireOrganization } from "@/server/page-access";
import type { Project } from "@/server/server-api";

export const metadata: Metadata = { title: "Project" };

async function People({ organizationId, project }: Readonly<{ organizationId: string; project: Project }>) {
  const members = await loadForPage((api) => api.listActiveMembers(organizationId));
  const people = members.map(({ id, user, email }) => ({ id, name: user.display_name, email }));
  return (
    <PageSection
      title="People"
      intro="Requesters, project managers and receivers see only the projects they are on."
      actions={<AssignPeople organizationId={organizationId} project={project} people={people} />}
    >
      {project.members?.length ? (
        <LinkList>
          {project.members.map((member) => (
            <ListRow key={member.id} title={member.display_name} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>Nobody is assigned to this project yet.</EmptyState>
      )}
    </PageSection>
  );
}

export default async function ProjectPage({ params }: PageProps<"/o/[organization]/projects/[project]">) {
  const { organization: slug, project: projectId } = await params;
  const { id } = await requireOrganization(slug);
  const [project, sites, canManage] = await Promise.all([
    loadForPage((api) => api.loadProject(id, projectId)),
    loadForPage((api) => api.listSites(id, projectId)),
    can(id, "project.manage"),
  ]);
  return (
    <Page
      title={project.name}
      intro={project.status === "ARCHIVED" ? `${project.code}, archived` : project.code}
      back={{ href: organizationPath(slug, "projects"), label: "Projects" }}
      actions={
        canManage && (
          <>
            <RenameProject organizationId={id} project={project} />
            <ArchiveProject organizationId={id} project={project} />
          </>
        )
      }
    >
      <PageSection title="Sites" actions={canManage && <AddSite organizationId={id} projectId={projectId} />}>
        {sites.length > 0 ? (
          <LinkList>
            {sites.map((site) => (
              <ListRow
                key={site.id}
                title={site.name}
                description={[site.address, !site.is_active && "Not for new requests"].filter(Boolean).join(" · ")}
                actions={canManage && <EditSite organizationId={id} site={site} />}
              />
            ))}
          </LinkList>
        ) : (
          <EmptyState>This project has no sites yet.</EmptyState>
        )}
      </PageSection>
      {canManage && <People organizationId={id} project={project} />}
    </Page>
  );
}

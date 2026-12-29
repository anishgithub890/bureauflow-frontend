import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { EmptyState, ListRow } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { AddSite } from "@/features/projects/add-site";
import { AssignPeople } from "@/features/projects/assign-people";
import { organizationPath } from "@/lib/sections";
import { canAdminister, loadForPage, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Project" };

async function People({ organizationId, projectId }: Readonly<{ organizationId: string; projectId: string }>) {
  const members = await loadForPage((api) => api.listActiveMembers(organizationId));
  const people = members.map(({ id, user, email }) => ({ id, name: user.display_name, email }));
  return (
    <PageSection title="People" intro="Requesters, project managers and receivers see only the projects they are on.">
      <AssignPeople organizationId={organizationId} projectId={projectId} people={people} />
    </PageSection>
  );
}

export default async function ProjectPage({ params }: PageProps<"/o/[organization]/projects/[project]">) {
  const { organization: slug, project: projectId } = await params;
  const { id } = await requireOrganization(slug);
  const [project, sites, canManage] = await Promise.all([
    loadForPage((api) => api.findProject(id, projectId)),
    loadForPage((api) => api.listSites(id, projectId)),
    canAdminister(id),
  ]);
  return (
    <Page
      title={project.name}
      intro={project.status === "ARCHIVED" ? `${project.code}, archived` : project.code}
      back={{ href: organizationPath(slug, "projects"), label: "Projects" }}
    >
      <PageSection title="Sites" actions={canManage && <AddSite organizationId={id} projectId={projectId} />}>
        {sites.length > 0 ? (
          <LinkList>
            {sites.map((site) => (
              <ListRow key={site.id} title={site.name} description={site.address} />
            ))}
          </LinkList>
        ) : (
          <EmptyState>This project has no sites yet.</EmptyState>
        )}
      </PageSection>
      {canManage && <People organizationId={id} projectId={projectId} />}
    </Page>
  );
}

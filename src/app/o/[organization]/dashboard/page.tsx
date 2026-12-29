import type { Metadata } from "next";
import { LinkList, LinkRow } from "@/components/link-list";
import { Page } from "@/components/page";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadVisibleSections, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ params }: PageProps<"/o/[organization]/dashboard">) {
  const organization = await requireOrganization((await params).organization);
  const sections = await loadVisibleSections(organization.id);
  if (sections.length === 0) {
    return (
      <Page
        title={organization.name}
        intro="Your roles do not give you access to anything yet. Ask an administrator of this organization for help."
      />
    );
  }
  return (
    <Page title={organization.name} intro="Choose where you want to work.">
      <LinkList>
        {sections.map((section) => (
          <LinkRow
            key={section}
            href={organizationPath(organization.slug, section)}
            title={SECTIONS[section].label}
            description={SECTIONS[section].description}
          />
        ))}
      </LinkList>
    </Page>
  );
}

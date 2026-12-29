import { AppShell } from "@/features/shell/app-shell";
import { loadVisibleSections, requireMe, requireOrganization } from "@/server/page-access";

export default async function OrganizationLayout({ children, params }: LayoutProps<"/o/[organization]">) {
  const organization = await requireOrganization((await params).organization);
  const [me, sections] = await Promise.all([requireMe(), loadVisibleSections(organization.id)]);
  return (
    <AppShell
      user={{ name: me.display_name, email: me.email }}
      organization={organization}
      organizations={me.organizations}
      sections={sections}
    >
      {children}
    </AppShell>
  );
}

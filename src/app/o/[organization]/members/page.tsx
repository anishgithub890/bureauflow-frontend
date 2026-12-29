import type { Metadata } from "next";
import { ListPages } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { InvitationList } from "@/features/members/invitation-list";
import { InviteMember } from "@/features/members/invite-member";
import { MemberList } from "@/features/members/member-list";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.members.label };

export default async function MembersPage({ params, searchParams }: PageProps<"/o/[organization]/members">) {
  const organization = await requireOrganization((await params).organization);
  const cursor = firstValue((await searchParams).cursor);
  const [me, { items, nextCursor }, invitations] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.listMembers(organization.id, cursor)),
    loadForPage((api) => api.listOpenInvitations(organization.id)),
  ]);
  return (
    <Page
      title={SECTIONS.members.label}
      intro={SECTIONS.members.description}
      actions={<InviteMember organizationId={organization.id} />}
    >
      <MemberList organizationId={organization.id} ownUserId={me.id} members={items} />
      <ListPages path={organizationPath(organization.slug, "members")} isFirst={!cursor} nextCursor={nextCursor} />
      {invitations.length > 0 && (
        <PageSection title="Open invitations" intro="To send a new link, invite the same address again.">
          <InvitationList organizationId={organization.id} invitations={invitations} />
        </PageSection>
      )}
    </Page>
  );
}

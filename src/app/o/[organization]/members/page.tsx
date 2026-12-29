import type { Metadata } from "next";
import { ListPages } from "@/components/list";
import { Page } from "@/components/page";
import { InviteMember } from "@/features/members/invite-member";
import { MemberList } from "@/features/members/member-list";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { loadForPage, requireMe, requireOrganization } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.members.label };

export default async function MembersPage({ params, searchParams }: PageProps<"/o/[organization]/members">) {
  const organization = await requireOrganization((await params).organization);
  const cursor = firstValue((await searchParams).cursor);
  const [me, { items, nextCursor }] = await Promise.all([
    requireMe(),
    loadForPage((api) => api.listMembers(organization.id, cursor)),
  ]);
  return (
    <Page
      title={SECTIONS.members.label}
      intro={SECTIONS.members.description}
      actions={<InviteMember organizationId={organization.id} />}
    >
      <MemberList organizationId={organization.id} ownUserId={me.id} members={items} />
      <ListPages path={organizationPath(organization.slug, "members")} isFirst={!cursor} nextCursor={nextCursor} />
    </Page>
  );
}

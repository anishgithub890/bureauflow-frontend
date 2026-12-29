import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CenteredPage } from "@/components/centered-page";
import { LinkList, LinkRow } from "@/components/link-list";
import { Button } from "@/components/ui/button";
import { organizationPath } from "@/lib/sections";
import { requireMe } from "@/server/page-access";

export const metadata: Metadata = { title: "Your organizations" };

export default async function OrganizationsPage() {
  const { organizations } = await requireMe();
  if (organizations.length === 0) redirect("/onboarding");
  return (
    <CenteredPage title="Choose an organization">
      <LinkList>
        {organizations.map(({ id, name, slug }) => (
          <LinkRow key={id} href={organizationPath(slug)} title={name} description={slug} isFullLoad />
        ))}
      </LinkList>
      <Button asChild variant="outline">
        <a href="/onboarding">New organization</a>
      </Button>
    </CenteredPage>
  );
}

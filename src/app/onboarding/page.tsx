import type { Metadata } from "next";
import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";
import { CreateOrganizationForm } from "@/features/organizations/create-organization-form";
import { requireMe } from "@/server/page-access";

export const metadata: Metadata = { title: "Create an organization" };

export default async function OnboardingPage() {
  const { organizations } = await requireMe();
  return (
    <CenteredPage
      title="Create your organization"
      intro="You become its administrator. If your company already uses BureauFlow, ask a colleague to invite you instead."
    >
      <CreateOrganizationForm />
      {organizations.length > 0 && (
        <Button asChild variant="link">
          <a href="/organizations">Back to your organizations</a>
        </Button>
      )}
    </CenteredPage>
  );
}

import type { Metadata } from "next";
import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";
import { AcceptInvitation } from "@/features/invitations/accept-invitation";
import { ACCEPT_PATH } from "@/features/invitations/invitation-token";
import { KeepInvitation } from "@/features/invitations/keep-invitation";
import { isLoggedIn, requireMe } from "@/server/page-access";

export const metadata: Metadata = { title: "Accept invitation" };

export default async function AcceptInvitationPage() {
  if (!(await isLoggedIn())) {
    return (
      <CenteredPage
        title="You are invited to BureauFlow"
        intro="Log in or register with the email address that received the invitation."
      >
        <KeepInvitation />
        <div className="grid gap-3">
          <Button asChild size="lg">
            <a href={`/api/auth/login?returnTo=${encodeURIComponent(ACCEPT_PATH)}`}>Log in to accept</a>
          </Button>
          <p className="text-sm text-muted-foreground">
            New here? Register on the next page, then open the link in your invitation email again.
          </p>
        </div>
      </CenteredPage>
    );
  }
  const { email } = await requireMe();
  return (
    <CenteredPage title="Join the organization" intro={`You are logged in as ${email}.`}>
      <KeepInvitation />
      <AcceptInvitation email={email} />
    </CenteredPage>
  );
}

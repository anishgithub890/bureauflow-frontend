import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";
import { LoginNotice } from "@/features/login/login-notice";
import { isLoggedIn } from "@/server/page-access";
import { safeReturnTo } from "@/server/request-safety";

export const metadata: Metadata = { title: "Log in" };

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const query = await searchParams;
  const returnTo = safeReturnTo(single(query.returnTo));
  const notice = single(query.notice);
  if (!notice && (await isLoggedIn())) redirect(returnTo);

  return (
    <CenteredPage
      title="Check every purchase before the money is spent"
      intro="Requests, budgets and approvals for your company in one place."
    >
      <LoginNotice code={notice} />
      <div className="grid gap-3">
        <Button asChild size="lg">
          {/* A plain link: this address leaves the app, so it must not be prefetched. */}
          <a href={`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`}>Log in</a>
        </Button>
        <p className="text-sm text-muted-foreground">New here? You can register on the next page.</p>
      </div>
    </CenteredPage>
  );
}

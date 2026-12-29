"use client";

import { useMutation } from "@tanstack/react-query";
import { ProblemAlert } from "@/components/problem-alert";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiProblem, browserApi, dataOf } from "@/lib/browser-api";
import { goTo } from "@/lib/go-to";
import { logOut } from "@/lib/log-out";
import { organizationPath } from "@/lib/sections";
import { ACCEPT_PATH, forgetInvitationToken, readInvitationToken } from "./invitation-token";

class NoToken extends Error {}

async function accept() {
  const token = readInvitationToken();
  if (!token) throw new NoToken();
  return dataOf(browserApi().POST("/invitations/accept", { body: { token } }));
}

const isRefused = (error: unknown) => error instanceof ApiProblem && error.problem.status === 404;

function explain(error: unknown, email: string): string | null {
  if (error instanceof NoToken) return "Open the link in your invitation email again.";
  if (!isRefused(error)) return null;
  return `This invitation cannot be used. It may have expired, been used already, or been sent to an address other than ${email}.`;
}

export function AcceptInvitation({ email }: Readonly<{ email: string }>) {
  const joining = useMutation({
    mutationFn: accept,
    onSuccess: ({ slug }) => {
      forgetInvitationToken();
      goTo(organizationPath(slug));
    },
  });
  // The token stays, so the invitation can be accepted after logging in again.
  const switching = useMutation({
    mutationFn: logOut,
    onSuccess: (loginPage) => goTo(`${loginPage}&returnTo=${encodeURIComponent(ACCEPT_PATH)}`),
  });
  const explanation = explain(joining.error, email);
  const isBusy = joining.isPending || joining.isSuccess;

  return (
    <div className="grid gap-6">
      {explanation ? (
        <Alert variant="destructive">
          <AlertDescription>{explanation}</AlertDescription>
        </Alert>
      ) : (
        <ProblemAlert error={joining.error ?? switching.error} />
      )}
      <div className="grid gap-3">
        <Button size="lg" disabled={isBusy} onClick={() => joining.mutate()}>
          {isBusy ? "Joining…" : "Accept invitation"}
        </Button>
        {isRefused(joining.error) && (
          <Button size="lg" variant="outline" disabled={switching.isPending} onClick={() => switching.mutate()}>
            Use another account
          </Button>
        )}
      </div>
    </div>
  );
}

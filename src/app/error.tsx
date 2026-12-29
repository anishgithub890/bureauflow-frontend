"use client";

import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";
import { TOO_MANY_REQUESTS } from "@/lib/too-many-requests";

type Props = Readonly<{ error: unknown; retry: () => void }>;

export default function ErrorPage({ error, retry }: Props) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  const isTooFast = reference === TOO_MANY_REQUESTS;
  return (
    <CenteredPage
      title={isTooFast ? "One moment, please" : "This page could not be loaded"}
      intro={
        isTooFast
          ? "You opened a lot of pages in a short time. Nothing is lost. Wait a minute, then try again."
          : `The service may be restarting. Please try again in a moment.${reference ? ` (Reference: ${reference})` : ""}`
      }
    >
      <Button onClick={retry}>Try again</Button>
    </CenteredPage>
  );
}

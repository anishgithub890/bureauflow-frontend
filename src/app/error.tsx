"use client";

import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";

type Props = Readonly<{ error: unknown; retry: () => void }>;

export default function ErrorPage({ error, retry }: Props) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <CenteredPage
      title="This page could not be loaded"
      intro={`The service may be restarting. Please try again in a moment.${reference ? ` (Reference: ${reference})` : ""}`}
    >
      <Button onClick={retry}>Try again</Button>
    </CenteredPage>
  );
}

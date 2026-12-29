import type { Metadata } from "next";
import { CenteredPage } from "@/components/centered-page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <CenteredPage title="Page not found" intro="The address may be wrong, or you may not have access to this page.">
      <Button asChild>
        <a href="/">Go to the start page</a>
      </Button>
    </CenteredPage>
  );
}

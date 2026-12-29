import { PageSection } from "@/components/page";
import type { DocumentKind } from "@/lib/documents";
import { loadForPage } from "@/server/page-access";
import { Comments } from "./comments";
import { Timeline } from "./timeline";

type Props = Readonly<{ organizationId: string; kind: DocumentKind; id: string }>;

/** The end of every document page: what people wrote and what happened. */
export async function DocumentActivity({ organizationId, kind, id }: Props) {
  const [comments, timeline] = await Promise.all([
    loadForPage((api) => api.listComments(organizationId, kind, id)),
    loadForPage((api) => api.listTimeline(organizationId, kind, id)),
  ]);
  const place = { organizationId, kind, id };
  return (
    <>
      <PageSection title="Comments">
        <Comments {...place} {...comments} />
      </PageSection>
      <PageSection title="History">
        <Timeline {...place} {...timeline} />
      </PageSection>
    </>
  );
}

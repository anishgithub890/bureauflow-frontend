import { EmptyState } from "@/components/list";
import { PageSection } from "@/components/page";
import type { Schema } from "@/lib/api-types";
import { loadForPage } from "@/server/page-access";
import { FileList } from "./file-list";
import { UploadFiles } from "./upload-files";

const KINDS = {
  REQUISITION: "requisitions",
  PURCHASE_ORDER: "purchase-orders",
  GOODS_RECEIPT: "receipts",
  INVOICE: "invoices",
} as const satisfies Record<Schema<"AttachmentSubject">, string>;

type Props = Readonly<{
  organizationId: string;
  type: Schema<"AttachmentSubject">;
  id: string;
  /** What belongs here, for example "The photo or scan of the invoice." */
  intro: string;
  canAdd: boolean;
}>;

/** Files that belong to a document. */
export async function FilesSection({ organizationId, type, id, intro, canAdd }: Props) {
  const files = await loadForPage((api) => api.listAttachments(organizationId, KINDS[type], id));
  return (
    <PageSection title="Files" intro={intro}>
      <div className="grid gap-3">
        {files.length > 0 && <FileList organizationId={organizationId} files={files} />}
        {canAdd ? (
          <UploadFiles organizationId={organizationId} type={type} id={id} />
        ) : (
          files.length === 0 && <EmptyState>There are no files.</EmptyState>
        )}
      </div>
    </PageSection>
  );
}

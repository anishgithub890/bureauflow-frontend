"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, describeError, inOrganization } from "@/lib/browser-api";
import { ACCEPTED, checkFile } from "./check-file";
import { putFile } from "./put-file";

type Props = Readonly<{ organizationId: string; type: Schema<"AttachmentSubject">; id: string }>;

/** An error that names the file, because several may be on their way. */
class FileProblem extends Error {
  override name = "FileProblem";
}

async function upload({ organizationId, type, id }: Props, file: File, onProgress: (share: number) => void) {
  const header = inOrganization(organizationId);
  const body = { subject_type: type, subject_id: id, file_name: file.name, size_bytes: file.size };
  const { attachment, upload: target } = await dataOf(
    browserApi().POST("/attachments/initiate", { params: header, body }),
  );
  await putFile(target.url, file, onProgress);
  const params = { ...header, path: { id: attachment.id } };
  await dataOf(browserApi().POST("/attachments/{id}/complete", { params }));
}

type Progress = Readonly<{ name: string; share: number }>;

/** Adds files to a document, one after the other. */
export function UploadFiles(subject: Props) {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const sending = useMutation({
    mutationFn: async (files: readonly File[]) => {
      for (const file of files) {
        const problem = checkFile(file);
        if (problem) throw new FileProblem(`${file.name}: ${problem}`);
      }
      for (const file of files) {
        setProgress({ name: file.name, share: 0 });
        await upload(subject, file, (share) => setProgress({ name: file.name, share })).catch((error: unknown) => {
          throw new FileProblem(`${file.name}: ${describeError(error)}`, { cause: error });
        });
        router.refresh();
      }
    },
    onSettled: () => setProgress(null),
  });
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4">
      <div className="grid gap-1">
        <label htmlFor="files" className="font-medium">
          Add files
        </label>
        <p id="files-help" className="text-sm text-muted-foreground">
          PDF, JPEG or PNG, up to 10 MB each. A file cannot be changed or removed later, so check it first.
        </p>
      </div>
      <input
        id="files"
        type="file"
        multiple
        accept={ACCEPTED}
        aria-describedby="files-help"
        disabled={sending.isPending}
        className="max-w-full text-sm file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-md file:border file:border-input file:bg-background file:px-4 file:font-medium disabled:opacity-50"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = ""; // so that the same file can be chosen again after an error
          if (files.length > 0) sending.mutate(files);
        }}
      />
      {progress && (
        <div className="grid gap-1 text-sm">
          <span>Uploading {progress.name}</span>
          <progress
            aria-label={`Uploading ${progress.name}`}
            value={progress.share}
            max={1}
            className="h-2 w-full accent-primary"
          />
        </div>
      )}
      {sending.error && (
        <Alert variant="destructive">
          <AlertDescription>{sending.error.message}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

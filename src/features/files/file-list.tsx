"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { LinkList } from "@/components/link-list";
import { ProblemAlert } from "@/components/problem-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { formatTime } from "@/lib/dates";
import { goTo } from "@/lib/go-to";
import { FILE_STATES } from "@/lib/states";

type Attachment = Schema<"Attachment">;

const REASONS: Record<Schema<"AttachmentRejection">, string> = {
  MISSING: "The file did not arrive. Add it again.",
  WRONG_TYPE: "The content is not what its name says. Save it as PDF, JPEG or PNG, then add it again.",
  TOO_LARGE: "The file is too large.",
  MALWARE: "A virus was found in this file, so nobody can open it. Tell the person who sent it to you.",
  UNSCANNABLE: "The file could not be checked. Remove its password, then add it again.",
};

const FIRST_WAIT = 1500;
const SLOWER_BY = 1.5;
const MOST_CHECKS = 12; // about six minutes; asking for ever would keep an idle login alive

/** The newest state of a file. While the virus check runs, it asks again, more and more slowly. */
function useCurrent(organizationId: string, file: Attachment): Attachment {
  const { data = file } = useQuery({
    queryKey: ["attachment", organizationId, file.id],
    queryFn: () => {
      const params = { ...inOrganization(organizationId), path: { id: file.id } };
      return dataOf(browserApi().GET("/attachments/{id}", { params }));
    },
    enabled: file.state === "QUARANTINED",
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: ({ state: { data: latest, dataUpdateCount, errorUpdateCount } }) => {
      const checks = dataUpdateCount + errorUpdateCount;
      if ((latest && latest.state !== "QUARANTINED") || checks >= MOST_CHECKS) return false;
      return FIRST_WAIT * SLOWER_BY ** checks;
    },
  });
  return data;
}

const inKilobytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-US")} KB`;

function FileRow({ organizationId, file }: Readonly<{ organizationId: string; file: Attachment }>) {
  const { id, file_name: name, size_bytes: size, uploaded_by: person, created_at: time, ...rest } = file;
  const { state, rejection_reason: reason } = { ...rest, ...useCurrent(organizationId, file) };
  const opening = useMutation({
    mutationFn: async () => {
      const params = { ...inOrganization(organizationId), path: { id } };
      const { url } = await dataOf(browserApi().GET("/attachments/{id}/download", { params }));
      goTo(url); // valid for a minute only, so it is used at once and never kept
    },
  });
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="grid min-w-0 gap-0.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium wrap-anywhere">
          {name} {state !== "CLEAN" && <StatusBadge {...FILE_STATES[state]} />}
        </p>
        <p className="text-sm text-muted-foreground">
          {inKilobytes(size)} · {person.display_name}, {formatTime(time)}
        </p>
        {state === "REJECTED" && reason && <p className="text-sm">{REASONS[reason]}</p>}
        <ProblemAlert error={opening.error} />
      </div>
      {state === "CLEAN" && (
        <Button variant="outline" size="sm" disabled={opening.isPending} onClick={() => opening.mutate()}>
          <Download aria-hidden />
          Download <span className="sr-only">{name}</span>
        </Button>
      )}
    </li>
  );
}

type Props = Readonly<{ organizationId: string; files: readonly Attachment[] }>;

/** Files of a document, also the ones that are being checked or were refused. */
export function FileList({ organizationId, files }: Props) {
  return (
    <LinkList label="Files">
      {files.map((file) => (
        <FileRow key={file.id} organizationId={organizationId} file={file} />
      ))}
    </LinkList>
  );
}

"use client";

import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ApiProblem, browserApi, inOrganization } from "@/lib/browser-api";

type Props = Readonly<{ organizationId: string; report: "spend" | "overdue"; projectId?: string }>;

const LABELS = { spend: "Download spending", overdue: "Download late items" } as const;

const isTooLarge = (error: unknown) => error instanceof ApiProblem && error.problem.code === "report_too_large";

function saveAs(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function download({ organizationId, report, projectId }: Props) {
  const params = { ...inOrganization(organizationId), query: { project_id: projectId } };
  const { data, error, response } = await browserApi().GET(`/reports/${report}.csv`, { params, parseAs: "blob" });
  if (!data) throw error ? new ApiProblem(error) : new Error("The API sent an empty file");
  const [, name] = /filename="?([^";]+)"?/.exec(response.headers.get("content-disposition") ?? "") ?? [];
  saveAs(data as Blob, name ?? `${report}.csv`);
}

/** Saves a report for a spreadsheet. The audit log records every download. */
export function DownloadReport(props: Props) {
  const change = useMutation({ mutationFn: () => download(props) });
  return (
    <div className="grid justify-items-end gap-2">
      <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate()}>
        <Download aria-hidden />
        {change.isPending ? "Preparing…" : LABELS[props.report]}
      </Button>
      {isTooLarge(change.error) ? (
        <Alert variant="destructive">
          <AlertDescription>The report is too large. Choose one project first.</AlertDescription>
        </Alert>
      ) : (
        <ProblemAlert error={change.error} />
      )}
    </div>
  );
}

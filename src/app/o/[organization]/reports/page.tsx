import type { Metadata } from "next";
import { FilterForm } from "@/components/filter-form";
import { EmptyState } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { DownloadReport } from "@/features/reports/download-report";
import { OverdueSection } from "@/features/reports/overdue-section";
import { SpendTable } from "@/features/reports/spend-table";
import { firstValue } from "@/lib/first-value";
import { organizationPath, SECTIONS } from "@/lib/sections";
import { ApiFailure } from "@/server/api-errors";
import { loadNames } from "@/server/names";
import { can, loadForPage, requireOrganization, requireSection } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.reports.label };

type ReportProps = Readonly<{ organizationId: string; projectId?: string }>;

const loadSpending = ({ organizationId, projectId }: ReportProps) =>
  loadForPage((api) => api.loadSpendReport(organizationId, projectId)).catch((error: unknown) => {
    if (error instanceof ApiFailure && error.code === "report_too_large") return "too-large" as const;
    throw error;
  });

async function Spending({ organizationId, projectId }: ReportProps) {
  const report = await loadSpending({ organizationId, projectId });
  return (
    <PageSection
      title="Spending"
      actions={<DownloadReport organizationId={organizationId} report="spend" projectId={projectId} />}
    >
      {report === "too-large" ? (
        <EmptyState>There is too much to show. Choose one project above.</EmptyState>
      ) : report.rows.length > 0 ? (
        <SpendTable report={report} />
      ) : (
        <EmptyState>There are no budgets yet.</EmptyState>
      )}
    </PageSection>
  );
}

export default async function ReportsPage({ params, searchParams }: PageProps<"/o/[organization]/reports">) {
  const { id, slug } = await requireOrganization((await params).organization);
  await requireSection(id, "reports");
  const project = firstValue((await searchParams).project) || undefined;
  const [names, overdue, canReadBudgets] = await Promise.all([
    loadNames(id),
    loadForPage((api) => api.loadOverdueReport(id, project)),
    can(id, "budget.read"),
  ]);
  const { approvals, requests, deliveries } = overdue;
  return (
    <Page
      title={SECTIONS.reports.label}
      intro={SECTIONS.reports.description}
      actions={<DownloadReport organizationId={id} report="overdue" projectId={project} />}
    >
      <FilterForm
        path={organizationPath(slug, "reports")}
        filters={[{ name: "project", label: "Project", value: project, options: names.projectOptions }]}
      />
      {approvals && <OverdueSection slug={slug} id="approvals" title="Late approvals" section={approvals} />}
      {requests && <OverdueSection slug={slug} id="requests" title="Requests not ordered in time" section={requests} />}
      {deliveries && <OverdueSection slug={slug} id="deliveries" title="Late deliveries" section={deliveries} />}
      {canReadBudgets && <Spending organizationId={id} projectId={project} />}
    </Page>
  );
}

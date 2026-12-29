import { screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { AuditTable } from "@/features/activity/audit-table";
import { DashboardFigures } from "@/features/dashboard/dashboard-figures";
import { DownloadReport } from "@/features/reports/download-report";
import { OverdueSection } from "@/features/reports/overdue-section";
import { SpendTable } from "@/features/reports/spend-table";
import type { Schema } from "@/lib/api-types";
import { formatDuration } from "@/lib/dates";
import { answerWithProblem, renderApp, send } from "../support/api-calls";
import { press } from "../support/dialogs";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

const figures = {
  allocated_minor: 100000,
  reserved_minor: 0,
  committed_minor: 0,
  spent_minor: 40000,
  available_minor: 60000,
};

test("the dashboard shows only what the user may see, and links to it", () => {
  renderApp(
    <DashboardFigures
      slug="acme"
      figures={{
        requisitions: { in_review_count: 2, late_count: 1, approval_time: { approved_count: 0 } },
        invoices: { exception_count: 3 },
      }}
    />,
  );
  expect(screen.getByRole("link", { name: /2 Requests waiting for approval/ })).toHaveAttribute(
    "href",
    "/o/acme/requisitions?state=IN_REVIEW",
  );
  expect(screen.getByRole("link", { name: /3 Invoices that do not match/ })).toHaveAttribute(
    "href",
    "/o/acme/invoices?state=EXCEPTION",
  );
  expect(screen.queryByText(/orders/i)).toBeNull();
  expect(screen.queryByText(/usually takes/)).toBeNull();
  expect(screen.queryByText("Available")).toBeNull();
});

test("the dashboard shows orders, money and how long approvals take", () => {
  renderApp(
    <DashboardFigures
      slug="acme"
      figures={{
        budget: figures,
        requisitions: {
          in_review_count: 0,
          late_count: 0,
          approval_time: { approved_count: 4, average_minutes: 300, median_minutes: 90, p90_minutes: 3000 },
        },
        purchase_orders: { open_count: 5, open_commitment_minor: 123400, late_delivery_count: 1 },
      }}
    />,
  );
  expect(screen.getByText(/An approval usually takes 2 hours/)).toBeVisible();
  expect(screen.getByText("AED 1,234.00")).toBeVisible();
  expect(screen.getByText("Available")).toBeVisible();
});

test.each([
  [0, "less than a minute"],
  [1, "1 minute"],
  [59, "59 minutes"],
  [90, "2 hours"],
  [3000, "2 days"],
])("%s minutes are %s", (minutes, text) => expect(formatDuration(minutes)).toBe(text));

test("late documents link to their page and say how late they are", () => {
  const item = {
    subject_type: "PURCHASE_ORDER",
    subject_id: "o-1",
    requisition_number: "PR-1",
    project_id: "p",
    project_code: "TOWER",
    due_date: "2027-01-01",
    days_late: 1,
  } as Schema<"OverdueItem">;
  renderApp(<OverdueSection slug="acme" title="Late deliveries" section={{ total: 120, items: [item] }} />);
  const link = screen.getByRole("link", { name: /Order for PR-1/ });
  expect(link).toHaveAttribute("href", "/o/acme/purchase-orders/o-1");
  expect(link).toHaveTextContent("1 day late");
  expect(screen.getByText(/The 1 oldest of 120/)).toBeVisible();
});

test("nothing late is good news", () => {
  renderApp(<OverdueSection slug="acme" title="Late deliveries" section={{ total: 0, items: [] }} />);
  expect(screen.getByText("Nothing is late.")).toBeVisible();
});

test("spending has a row per budget and the total", () => {
  const row = {
    ...figures,
    budget_id: "b",
    project_id: "p",
    project_code: "T",
    project_name: "Marina Tower",
    cost_category_id: "c",
    cost_category_name: "Electrical",
  };
  renderApp(<SpendTable report={{ rows: [row], total: { ...figures, spent_minor: 70000 } }} />);
  expect(screen.getByRole("cell", { name: "Marina Tower" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "AED 700.00" })).toBeVisible();
});

test("downloads a report under the name the API gives", async () => {
  const saved: string[] = [];
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:1", revokeObjectURL: vi.fn() }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const headers = { "content-type": "text/csv", "content-disposition": 'attachment; filename="spend-2027.csv"' };
  send.mockResolvedValue(new Response("a,b", { headers }));
  const user = renderApp(<DownloadReport organizationId="org-1" report="spend" projectId="p-1" />);
  await press(user, "Download spending");
  await vi.waitFor(() => expect(saved).toEqual(["spend-2027.csv"]));
  const { pathname, search } = new URL(send.mock.calls[0]![0].url);
  expect(pathname + search).toBe("/api/bff/reports/spend.csv?project_id=p-1");
});

test("a report that is too large says what to do", async () => {
  answerWithProblem(422, "report_too_large", { detail: "Too many rows." });
  const user = renderApp(<DownloadReport organizationId="org-1" report="overdue" />);
  await press(user, "Download late items");
  expect(await screen.findByRole("alert")).toHaveTextContent("The report is too large. Choose one project first.");
});

test("the audit log says who did what, with the details one click away", async () => {
  const entry = {
    id: "a-1",
    actor: { id: "u", display_name: "Chen" },
    action: "member.set_roles",
    entity_type: "member",
    entity_id: "m-1",
    correlation_id: "trace-9",
    before: { roles: ["AUDITOR"] },
    after: { roles: ["RECEIVER"] },
    created_at: "2027-01-01T08:00:00Z",
  } as Schema<"AuditLog">;
  renderApp(<AuditTable path="/o/acme/audit-log" entries={[entry]} />);
  const row = within(screen.getByRole("cell", { name: "Chen" }).closest("tr")!);
  expect(row.getByText("Roles changed")).toBeVisible();
  expect(row.getByText(/AUDITOR/)).toBeInTheDocument();
  expect(row.getByRole("link", { name: "All changes of this member" })).toHaveAttribute(
    "href",
    "/o/acme/audit-log?entity=m-1",
  );
});

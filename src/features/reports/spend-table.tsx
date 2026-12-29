import { DataTable } from "@/components/data-table";
import type { Schema } from "@/lib/api-types";
import { formatMoney } from "@/lib/money";

const amounts = (row: Schema<"BudgetFigures">) => [
  formatMoney(row.allocated_minor),
  formatMoney(row.reserved_minor),
  formatMoney(row.committed_minor),
  formatMoney(row.spent_minor),
  formatMoney(row.available_minor),
];

/** Budget and spending, one row for each cost category of a project. */
export function SpendTable({ report: { rows, total } }: Readonly<{ report: Schema<"SpendReport"> }>) {
  return (
    <DataTable
      caption="Spending"
      columns={[
        { label: "Project" },
        { label: "Cost category" },
        { label: "Allocated", isNumber: true },
        { label: "Reserved", isNumber: true },
        { label: "Committed", isNumber: true },
        { label: "Spent", isNumber: true },
        { label: "Available", isNumber: true },
      ]}
      rows={[
        ...rows.map((row) => ({
          key: row.budget_id,
          cells: [row.project_name, row.cost_category_name, ...amounts(row)],
        })),
        {
          key: "total",
          cells: ["Total", "", ...amounts(total)].map((text) => (
            <span key={text} className="font-semibold">
              {text}
            </span>
          )),
        },
      ]}
    />
  );
}

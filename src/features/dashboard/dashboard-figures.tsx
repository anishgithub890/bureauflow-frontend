import Link from "next/link";
import { PageSection } from "@/components/page";
import { BudgetFigures } from "@/features/budgets/budget-figures";
import type { Schema } from "@/lib/api-types";
import { formatDuration } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { organizationPath } from "@/lib/sections";

type Figure = Readonly<{ value: string | number; label: string; href: string }>;
type Props = Readonly<{ slug: string; figures: Schema<"Dashboard"> }>;

/** The API leaves out what the user may not see. A missing figure is not a zero. */
function figuresOf({ slug, figures: { requisitions, purchase_orders: orders, invoices } }: Props): Figure[] {
  const [requests, orderList, invoiceList, reports] = (
    ["requisitions", "purchase-orders", "invoices", "reports"] as const
  ).map((section) => organizationPath(slug, section));
  return [
    ...(requisitions
      ? [
          {
            value: requisitions.in_review_count,
            label: "Requests waiting for approval",
            href: `${requests}?state=IN_REVIEW`,
          },
          { value: requisitions.late_count, label: "Requests not ordered in time", href: `${reports}#requests` },
        ]
      : []),
    ...(orders
      ? [
          { value: orders.open_count, label: "Running orders", href: orderList! },
          { value: orders.late_delivery_count, label: "Late deliveries", href: `${reports}#deliveries` },
          { value: formatMoney(orders.open_commitment_minor), label: "Ordered, not invoiced yet", href: orderList! },
        ]
      : []),
    ...(invoices
      ? [
          {
            value: invoices.exception_count,
            label: "Invoices that do not match",
            href: `${invoiceList}?state=EXCEPTION`,
          },
        ]
      : []),
  ];
}

/** The state of purchasing at a glance. Every figure leads to its details. */
export function DashboardFigures({ slug, figures }: Props) {
  const items = figuresOf({ slug, figures });
  const usualTime = figures.requisitions?.approval_time.median_minutes;
  return (
    <>
      {items.length > 0 && (
        <PageSection
          title="Overview"
          intro={
            usualTime === undefined
              ? undefined
              : `An approval usually takes ${formatDuration(usualTime)}, measured over the last 90 days.`
          }
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(({ value, label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="grid h-full content-start gap-1 rounded-lg border bg-card p-4 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="text-2xl font-semibold tabular-nums">{value}</span>{" "}
                  <span className="text-sm text-muted-foreground">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageSection>
      )}
      {figures.budget && (
        <PageSection title="Budgets together">
          <BudgetFigures figures={figures.budget} />
        </PageSection>
      )}
    </>
  );
}

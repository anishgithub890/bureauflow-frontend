import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { PageSection } from "@/components/page";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { documentPath } from "@/lib/documents";

type Item = Schema<"OverdueItem">;

const nameOf = ({ subject_type: type, requisition_number: request, order_number: order }: Item) =>
  type === "REQUISITION" ? request : (order ?? `Order for ${request}`);

type Props = Readonly<{ slug: string; id?: string; title: string; section: Schema<"OverdueSection"> }>;

/** Documents that should have moved on by now, the oldest first. */
export function OverdueSection({ slug, id, title, section: { total, items } }: Props) {
  return (
    <div id={id} className="scroll-mt-4">
      <PageSection
        title={`${title} (${total})`}
        intro={total > items.length ? `The ${items.length} oldest of ${total}. The CSV file has them all.` : undefined}
      >
        {items.length > 0 ? (
          <LinkList>
            {items.map((item) => (
              <LinkRow
                key={item.subject_id}
                href={documentPath(slug, item.subject_type, item.subject_id)}
                title={nameOf(item)}
                description={`Project ${item.project_code} · due on ${formatDate(item.due_date)}`}
                amount={`${item.days_late} ${item.days_late === 1 ? "day" : "days"} late`}
              />
            ))}
          </LinkList>
        ) : (
          <EmptyState>Nothing is late.</EmptyState>
        )}
      </PageSection>
    </div>
  );
}

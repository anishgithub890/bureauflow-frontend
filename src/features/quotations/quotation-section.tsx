import Link from "next/link";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { PageSection } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { QUOTATION_STATES } from "@/lib/states";
import { QuotationComparison } from "./quotation-comparison";

type Quotation = Schema<"Quotation">;
type Props = Readonly<{
  /** Address of this request's quotations */
  path: string;
  requestedLines: readonly Schema<"RequisitionLine">[];
  quotations: readonly Quotation[];
  /** The user may add quotations, and there is no order yet */
  canAdd: boolean;
}>;

function describe({ reference, valid_until: lastDay, selection }: Quotation): string {
  const isExpired = lastDay !== undefined && lastDay < today();
  return [
    reference,
    lastDay && (isExpired ? `expired on ${formatDate(lastDay)}` : `valid until ${formatDate(lastDay)}`),
    selection && `selected by ${selection.selected_by.display_name}: “${selection.reason}”`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The offers for a request: a comparison of the finished ones, then the list. */
export function QuotationSection({ path, requestedLines, quotations, canAdd }: Props) {
  const finished = quotations.filter(({ state }) => state !== "DRAFT");
  return (
    <PageSection
      title="Quotations"
      intro="What suppliers offer for this request."
      actions={
        canAdd && (
          <Button asChild variant={quotations.length > 0 ? "outline" : "default"}>
            <Link href={`${path}/new`}>Add quotation</Link>
          </Button>
        )
      }
    >
      {finished.length > 1 && <QuotationComparison requestedLines={requestedLines} quotations={finished} />}
      {quotations.length > 0 ? (
        <LinkList>
          {quotations.map((quotation) => (
            <LinkRow
              key={quotation.id}
              href={`${path}/${quotation.id}`}
              title={quotation.supplier.name}
              status={<StatusBadge {...QUOTATION_STATES[quotation.state]} />}
              description={describe(quotation)}
              amount={formatMoney(quotation.gross_minor)}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>There are no quotations yet.</EmptyState>
      )}
    </PageSection>
  );
}

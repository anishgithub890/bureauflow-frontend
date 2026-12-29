import Link from "next/link";
import { LinkList } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { PageSection } from "@/components/page";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { InvoiceRow } from "./invoice-row";

type Props = Readonly<{
  slug: string;
  invoices: readonly Schema<"InvoiceSummary">[];
  /** Where a new invoice is entered; leave it out if the user may not do that */
  newHref?: string;
}>;

/** The supplier's invoices for an order. */
export function InvoiceSection({ slug, invoices, newHref }: Props) {
  return (
    <PageSection
      title="Invoices"
      actions={
        newHref && (
          <Button asChild variant="outline">
            <Link href={newHref}>Enter invoice</Link>
          </Button>
        )
      }
    >
      {invoices.length > 0 ? (
        <LinkList>
          {invoices.map((invoice) => (
            <InvoiceRow key={invoice.id} slug={slug} invoice={invoice} />
          ))}
        </LinkList>
      ) : (
        <EmptyState>There are no invoices for this order yet.</EmptyState>
      )}
    </PageSection>
  );
}

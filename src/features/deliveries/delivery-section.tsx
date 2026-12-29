import Link from "next/link";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState } from "@/components/list";
import { PageSection } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { formatDate } from "@/lib/dates";
import { RECEIPT_STATES } from "@/lib/states";

type Receipt = Schema<"Receipt">;

/** A delivery has no number before it is confirmed. */
export const deliveryName = ({ number }: Pick<Receipt, "number">) => number ?? "Delivery, not confirmed yet";

type Props = Readonly<{ orderPath: string; receipts: readonly Receipt[]; canAdd: boolean }>;

/** The deliveries of an order. */
export function DeliverySection({ orderPath, receipts, canAdd }: Props) {
  return (
    <PageSection
      title="Deliveries"
      actions={
        canAdd && (
          <Button asChild>
            <Link href={`${orderPath}/deliveries/new`}>Record delivery</Link>
          </Button>
        )
      }
    >
      {receipts.length > 0 ? (
        <LinkList>
          {receipts.map((receipt) => (
            <LinkRow
              key={receipt.id}
              href={`${orderPath}/deliveries/${receipt.id}`}
              title={deliveryName(receipt)}
              status={<StatusBadge {...RECEIPT_STATES[receipt.state]} />}
              description={[
                `received on ${formatDate(receipt.received_on)} by ${receipt.received_by.display_name}`,
                receipt.delivery_note && `delivery note ${receipt.delivery_note}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        </LinkList>
      ) : (
        <EmptyState>Nothing has arrived yet.</EmptyState>
      )}
    </PageSection>
  );
}

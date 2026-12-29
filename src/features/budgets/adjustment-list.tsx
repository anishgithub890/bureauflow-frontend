import { LinkList } from "@/components/link-list";
import { EmptyState, ListRow } from "@/components/list";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { ADJUSTMENT_STATES } from "@/lib/states";
import { DecideAdjustment } from "./budget-dialogs";
import { describeAdjustment } from "./describe-adjustment";

type Adjustment = Schema<"BudgetAdjustment">;
type Props = Readonly<{
  organizationId: string;
  ownUserId: string;
  canApprove: boolean;
  adjustments: readonly Adjustment[];
}>;

/** Proposed changes. The person who proposed one cannot approve it. */
export function AdjustmentList({ organizationId, ownUserId, canApprove, adjustments }: Props) {
  if (adjustments.length === 0) return <EmptyState>Nobody has proposed an amount yet.</EmptyState>;
  return (
    <LinkList>
      {adjustments.map((adjustment) => {
        const isPending = adjustment.state === "PENDING";
        const isOwn = adjustment.proposed_by.id === ownUserId;
        return (
          <ListRow
            key={adjustment.id}
            title={
              <>
                {describeAdjustment(adjustment.amount_minor)} <StatusBadge {...ADJUSTMENT_STATES[adjustment.state]} />
              </>
            }
            description={
              <>
                <p className="whitespace-pre-line text-foreground">{adjustment.reason}</p>
                <p>
                  Proposed by {adjustment.proposed_by.display_name} · {formatTime(adjustment.created_at)}
                </p>
                {adjustment.decided_by && (
                  <p>
                    Decided by {adjustment.decided_by.display_name}
                    {adjustment.decision_reason && `: “${adjustment.decision_reason}”`}
                  </p>
                )}
                {isPending && isOwn && canApprove && <p>You proposed this, so someone else must approve it.</p>}
              </>
            }
            actions={
              isPending &&
              !isOwn &&
              canApprove && <DecideAdjustment organizationId={organizationId} adjustment={adjustment} />
            }
          />
        );
      })}
    </LinkList>
  );
}

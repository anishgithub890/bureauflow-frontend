"use client";

import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";

type Props = Readonly<{ organizationId: string; ownUserId: string; tasks: readonly Schema<"ApprovalTask">[] }>;

/** Asks for a decision on the document of this page, if it is this user's turn. */
export function DecisionPanel({ organizationId, ownUserId, tasks }: Props) {
  const task = tasks.find(
    ({ state, candidates = [] }) => state === "PENDING" && candidates.some(({ id }) => id === ownUserId),
  );
  if (!task) return null;
  const paramsWith = (key: string) => ({ ...onceInOrganization(organizationId, key), path: { id: task.id } });
  return (
    <section
      aria-label="Your decision"
      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary bg-accent p-4"
    >
      <div>
        <h2 className="font-semibold">Waiting for your decision</h2>
        <p className="text-sm text-muted-foreground">Step: {task.step_name}</p>
      </div>
      <div className="flex gap-2">
        <ReasonDialog
          trigger={<Button>Approve</Button>}
          title="Approve this?"
          description="It moves on to the next step, or is approved if this is the last one. You cannot take it back."
          action="Approve"
          isOptional
          save={(reason, key) => {
            const body = reason ? { reason } : {};
            return dataOf(browserApi().POST("/approval-tasks/{id}/approve", { params: paramsWith(key), body }));
          }}
        />
        <ReasonDialog
          trigger={<Button variant="outline">Reject</Button>}
          title="Reject this?"
          description="The person who asked for it sees your reason. You cannot take it back."
          action="Reject"
          isDestructive
          save={(reason, key) =>
            dataOf(browserApi().POST("/approval-tasks/{id}/reject", { params: paramsWith(key), body: { reason } }))
          }
        />
      </div>
    </section>
  );
}

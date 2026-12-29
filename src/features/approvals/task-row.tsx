import { LinkRow } from "@/components/link-list";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { documentPath } from "@/lib/documents";
import { formatMoney } from "@/lib/money";
import { TASK_STATES } from "@/lib/states";

type Task = Schema<"ApprovalTask">;

/** An order has no number before it is issued, so it is named after its requisition. */
const nameOf = ({ subject_type: type, subject_number: number, requisition_number: request }: Task) =>
  type === "REQUISITION" ? `Request ${request ?? number ?? ""}` : `Order ${number ?? `for ${request ?? "a request"}`}`;

/** A decision someone is waiting for. It opens the document, where the decision is made. */
export function TaskRow({ slug, task }: Readonly<{ slug: string; task: Task }>) {
  return (
    <LinkRow
      href={documentPath(slug, task.subject_type, task.subject_id)}
      title={nameOf(task)}
      status={<StatusBadge {...TASK_STATES[task.state]} />}
      description={`${task.step_name} · since ${formatTime(task.created_at)}`}
      amount={task.gross_minor === undefined ? undefined : formatMoney(task.gross_minor)}
    />
  );
}

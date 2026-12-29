import { LinkList } from "@/components/link-list";
import { ListRow } from "@/components/list";
import { StatusBadge } from "@/components/status-badge";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { TASK_STATES } from "@/lib/states";

function describe({ state, candidates = [], decided_by: person, decided_at: time }: Schema<"ApprovalTask">): string {
  if (state === "PENDING")
    return `Can be decided by ${candidates.map((user) => user.display_name).join(", ") || "nobody"}`;
  return [person?.display_name, time && formatTime(time)].filter(Boolean).join(" · ");
}

/** Every approval step so far, with who decided and why. */
export function ApprovalHistory({ tasks }: Readonly<{ tasks: readonly Schema<"ApprovalTask">[] }>) {
  return (
    <LinkList>
      {tasks.map((task) => (
        <ListRow
          key={task.id}
          title={
            <>
              {task.step_name} <StatusBadge {...TASK_STATES[task.state]} />
            </>
          }
          description={
            <>
              <p>{describe(task)}</p>
              {task.reason && <p className="whitespace-pre-line text-foreground">“{task.reason}”</p>}
            </>
          }
        />
      ))}
    </LinkList>
  );
}

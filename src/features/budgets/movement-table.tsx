import { DataTable } from "@/components/data-table";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

type Movement = Schema<"BudgetMovement">;

const TYPES: Record<Movement["movement_type"], string> = {
  ALLOCATE: "Budget changed",
  RESERVE: "Reserved for a request",
  RELEASE_RESERVATION: "Reservation released",
  COMMIT: "Order issued",
  RELEASE_COMMITMENT: "Order amount released",
  RECOGNIZE: "Invoice authorized",
  REVERSE_RECOGNITION: "Invoice reversed",
};

const change = (minor: number) => (minor === 0 ? "–" : `${minor > 0 ? "+" : ""}${formatMoney(minor)}`);

/** Every entry in the ledger of a budget, newest first. */
export function MovementTable({ movements }: Readonly<{ movements: readonly Movement[] }>) {
  return (
    <DataTable
      caption="Budget movements"
      columns={[
        { label: "Date" },
        { label: "What happened" },
        { label: "Allocated", isNumber: true },
        { label: "Reserved", isNumber: true },
        { label: "Committed", isNumber: true },
        { label: "Spent", isNumber: true },
      ]}
      rows={movements.map((movement) => ({
        key: movement.id,
        cells: [
          formatTime(movement.created_at),
          <>
            {TYPES[movement.movement_type]}
            <span className="block text-muted-foreground">{movement.actor.display_name}</span>
          </>,
          change(movement.allocated_delta),
          change(movement.reserved_delta),
          change(movement.committed_delta),
          change(movement.spent_delta),
        ],
      }))}
    />
  );
}

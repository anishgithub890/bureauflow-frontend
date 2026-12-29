import Link from "next/link";
import { DataTable } from "@/components/data-table";
import { nameOfAction } from "@/lib/actions";
import type { Schema } from "@/lib/api-types";
import { formatTime } from "@/lib/dates";
import { withQuery } from "@/lib/query";

type Entry = Schema<"AuditLog">;

const asText = (value?: object) => (value ? JSON.stringify(value, null, 2) : "–");

function Evidence({ before, after, correlation_id: trace }: Entry) {
  return (
    <details>
      <summary className="cursor-pointer text-primary">Show</summary>
      <dl className="mt-2 grid gap-2">
        {[
          ["Before", asText(before)],
          ["After", asText(after)],
          ["Reference for support", trace],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono text-xs break-all whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** Changes in the organization, newest first. */
export function AuditTable({ path, entries }: Readonly<{ path: string; entries: readonly Entry[] }>) {
  return (
    <DataTable
      caption="Audit log"
      columns={[{ label: "When" }, { label: "Who" }, { label: "What" }, { label: "Record" }, { label: "Details" }]}
      rows={entries.map((entry) => {
        const record = entry.entity_type.replaceAll("_", " ");
        return {
          key: entry.id,
          cells: [
            formatTime(entry.created_at),
            entry.actor?.display_name ?? "BureauFlow",
            nameOfAction(entry.action),
            <Link
              key="record"
              href={withQuery(path, { entity: entry.entity_id })}
              aria-label={`All changes of this ${record}`}
              className="text-primary underline underline-offset-4"
            >
              {record}
            </Link>,
            <Evidence key="evidence" {...entry} />,
          ],
        };
      })}
    />
  );
}

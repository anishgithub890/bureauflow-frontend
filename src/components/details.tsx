import type { ReactNode } from "react";

type Props = Readonly<{ items: readonly Readonly<{ label: string; value: ReactNode }>[] }>;

/** Facts about a document. Facts without a value are left out. */
export function Details({ items }: Props) {
  return (
    <dl className="grid gap-x-8 gap-y-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
      {items
        .filter(({ value }) => value !== undefined && value !== null && value !== "" && value !== false)
        .map(({ label, value }) => (
          <div key={label} className="grid min-w-0 content-start gap-0.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words whitespace-pre-line">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

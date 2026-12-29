import { cn } from "cn";
import type { ReactNode } from "react";

type Props = Readonly<{
  /** Names the table for screen readers */
  caption: string;
  columns: readonly Readonly<{ label: string; isNumber?: boolean }>[];
  rows: readonly Readonly<{ key: string; cells: readonly ReactNode[] }>[];
  /** Totals below the table. They stay in view when the table scrolls sideways. */
  footer?: readonly Readonly<{ label: string; value: ReactNode }>[];
}>;

const cell = (isNumber?: boolean) => cn("px-4 py-3 align-top", isNumber && "text-right whitespace-nowrap tabular-nums");

/** Figures in rows and columns. On a small screen the table scrolls sideways inside its own box. */
export function DataTable({ caption, columns, rows, footer = [] }: Props) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card print:overflow-visible">
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset print:overflow-visible"
      >
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              {columns.map(({ label, isNumber }, index) => (
                <th key={index} scope="col" className={cn(cell(isNumber), "font-medium")}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ key, cells }) => (
              <tr key={key}>
                {cells.map((content, index) => (
                  <td key={index} className={cell(columns[index]?.isNumber)}>
                    {content}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer.length > 0 && (
        <dl aria-label={`Totals of ${caption}`} className="grid gap-2 border-t px-4 py-3 text-sm sm:justify-end">
          {footer.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-10 last:font-semibold">
              <dt>{label}</dt>
              <dd className="whitespace-nowrap tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

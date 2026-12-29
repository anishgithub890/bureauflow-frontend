import { cn } from "cn";
import type { ReactNode } from "react";

type Props = Readonly<{
  /** Names the table for screen readers */
  caption: string;
  columns: readonly Readonly<{ label: string; isNumber?: boolean }>[];
  rows: readonly Readonly<{ key: string; cells: readonly ReactNode[] }>[];
  /** Totals below the last column */
  footer?: readonly Readonly<{ label: string; value: ReactNode }>[];
}>;

const cell = (isNumber?: boolean) => cn("px-4 py-3 align-top", isNumber && "text-right whitespace-nowrap tabular-nums");

/** Figures in rows and columns. On a small screen the table scrolls sideways inside its own box. */
export function DataTable({ caption, columns, rows, footer = [] }: Props) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-lg border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible"
    >
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {columns.map(({ label, isNumber }) => (
              <th key={label} scope="col" className={cn(cell(isNumber), "font-medium")}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(({ key, cells }) => (
            <tr key={key}>
              {cells.map((content, index) => (
                <td key={columns[index]?.label ?? index} className={cell(columns[index]?.isNumber)}>
                  {content}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer.length > 0 && (
          <tfoot className="border-t">
            {footer.map(({ label, value }) => (
              <tr key={label} className="last:font-semibold">
                <th scope="row" colSpan={columns.length - 1} className="px-4 py-2 text-right font-[inherit]">
                  {label}
                </th>
                <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">{value}</td>
              </tr>
            ))}
          </tfoot>
        )}
      </table>
    </div>
  );
}

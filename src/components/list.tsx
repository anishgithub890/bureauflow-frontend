import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { withQuery, type Query } from "@/lib/query";

type RowProps = Readonly<{ title: ReactNode; description?: ReactNode; actions?: ReactNode }>;

/** A row that shows something, with optional actions. Put it in a LinkList. */
export function ListRow({ title, description, actions }: RowProps) {
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="grid min-w-0 gap-0.5">
        <p className="font-medium break-words">{title}</p>
        {description && <div className="text-sm break-words text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </li>
  );
}

/** Says why a list is empty and what to do next. */
export function EmptyState({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="rounded-lg border bg-card px-4 py-6 text-muted-foreground">{children}</p>;
}

type PagesProps = Readonly<{
  path: string;
  /** Filters to keep while moving through the pages */
  query?: Query;
  isFirst: boolean;
  nextCursor: string | null;
}>;

/** Moves through a long list. Shows nothing when everything fits on one page. */
export function ListPages({ path, query, isFirst, nextCursor }: PagesProps) {
  if (isFirst && !nextCursor) return null;
  return (
    <nav aria-label="Pages" className="flex gap-2">
      {!isFirst && (
        <Button asChild variant="outline">
          <Link href={withQuery(path, query)}>First page</Link>
        </Button>
      )}
      {nextCursor && (
        <Button asChild variant="outline">
          <Link href={withQuery(path, { ...query, cursor: nextCursor })}>Next page</Link>
        </Button>
      )}
    </nav>
  );
}

import { cn } from "cn";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** A bordered list in which every row opens a page. */
export function LinkList({ label, children }: Readonly<{ label?: string; children: ReactNode }>) {
  return (
    <ul aria-label={label} className="divide-y rounded-lg border bg-card">
      {children}
    </ul>
  );
}

type RowProps = Readonly<{
  href: string;
  title: string;
  description: string;
  /** A StatusBadge */
  status?: ReactNode;
  amount?: string;
  /** Loads a new page, so nothing of the current organization stays in memory. */
  isFullLoad?: boolean;
  /** Runs when the row is opened. For client components only. */
  onOpen?: () => void;
}>;

export function LinkRow({ href, title, description, status, amount, isFullLoad = false, onOpen }: RowProps) {
  const Anchor = isFullLoad ? "a" : Link;
  return (
    <li>
      <Anchor
        href={href}
        onClick={onOpen}
        className="flex min-h-14 items-center gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium wrap-anywhere">{title}</span> {status}
          </span>{" "}
          <span className="text-sm break-words text-muted-foreground">{description}</span>
        </span>{" "}
        {amount && <span className="ml-auto shrink-0 text-sm font-medium tabular-nums">{amount}</span>}
        <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted-foreground", !amount && "ml-auto")} />
      </Anchor>
    </li>
  );
}

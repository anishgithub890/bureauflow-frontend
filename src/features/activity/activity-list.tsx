"use client";

import type { ReactNode } from "react";
import { EmptyState } from "@/components/list";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";
import { useOlder } from "./use-older";

type Page<Item> = Readonly<{ items: readonly Item[]; nextCursor: string | null }>;

export type ActivityListProps<Item> = Page<Item> &
  Readonly<{
    /** Names the list for screen readers */
    label: string;
    olderLabel: string;
    emptyText: string;
    load: (cursor: string) => Promise<Page<Item>>;
    children: (item: Item) => ReactNode;
  }>;

function Entries<Item extends { id: string }>(props: ActivityListProps<Item>) {
  const { label, olderLabel, emptyText, load, children } = props;
  const { items, showOlder, isLoading, error } = useOlder(props, load);
  if (items.length === 0) return <EmptyState>{emptyText}</EmptyState>;
  return (
    <div className="grid gap-3">
      <ul aria-label={label} className="divide-y rounded-lg border bg-card">
        {items.map((item) => (
          <li key={item.id} className="grid gap-0.5 px-4 py-3">
            {children(item)}
          </li>
        ))}
      </ul>
      <ProblemAlert error={error} />
      {showOlder && (
        <Button variant="outline" className="justify-self-start" disabled={isLoading} onClick={showOlder}>
          {isLoading ? "Loading…" : olderLabel}
        </Button>
      )}
    </div>
  );
}

/** Entries with the newest first. When the first page changes, older pages are dropped, so none is missed. */
export function ActivityList<Item extends { id: string }>(props: ActivityListProps<Item>) {
  return <Entries key={`${props.items[0]?.id}-${props.nextCursor}`} {...props} />;
}

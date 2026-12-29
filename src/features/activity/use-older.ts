import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

type Loaded<Item> = Readonly<{ items: readonly Item[]; nextCursor: string | null }>;

/** The first page comes from the server. This adds older pages below it. */
export function useOlder<Item>(first: Loaded<Item>, load: (cursor: string) => Promise<Loaded<Item>>) {
  const [older, setOlder] = useState<Loaded<Item>>({ items: [], nextCursor: first.nextCursor });
  const { nextCursor } = older;
  const loading = useMutation({
    mutationFn: load,
    onSuccess: (page) => setOlder(({ items }) => ({ items: [...items, ...page.items], nextCursor: page.nextCursor })),
  });
  return {
    items: [...first.items, ...older.items],
    showOlder: nextCursor ? () => loading.mutate(nextCursor) : undefined,
    isLoading: loading.isPending,
    error: loading.error,
  };
}

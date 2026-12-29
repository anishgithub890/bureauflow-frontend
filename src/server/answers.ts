import "server-only";
import type { components } from "@/generated/api";
import { ApiFailure, NotVisible, TooManyRequests, Unauthenticated } from "./api-errors";

const HIDDEN = [400, 403, 404];

export const LARGEST_PAGE = 100;

export type ListPage<T> = Readonly<{ items: T[]; nextCursor: string | null }>;

type Problem = components["schemas"]["Problem"];
type Answer<T> = Readonly<{ data?: T; error?: unknown; response: Response }>;

/** Returns the body of a good answer and turns every other status into the right error. */
export function bodyOf<T>(path: string, { data, error, response }: Answer<T>): T {
  if (data !== undefined) return data;
  if (response.status === 401) throw new Unauthenticated();
  const message = `GET ${path} answered ${response.status}`;
  if (HIDDEN.includes(response.status)) throw new NotVisible(message);
  if (response.status === 429) throw new TooManyRequests(message);
  throw new ApiFailure(message, { code: (error as Problem | undefined)?.code });
}

export function pageOf<T>(
  path: string,
  answer: Answer<{ data: T[]; meta: { next_cursor?: string | null } }>,
): ListPage<T> {
  const { data, meta } = bodyOf(path, answer);
  return { items: data, nextCursor: meta.next_cursor ?? null };
}

/** Reads a list page by page, only as far as the caller needs. */
export async function* everyItem<T>(load: (cursor?: string) => Promise<ListPage<T>>): AsyncGenerator<T> {
  let cursor: string | null | undefined;
  do {
    const page: ListPage<T> = await load(cursor ?? undefined);
    yield* page.items;
    cursor = page.nextCursor;
  } while (cursor);
}

export const organizationHeader = (organizationId: string) => ({ header: { "X-Organization-Id": organizationId } });

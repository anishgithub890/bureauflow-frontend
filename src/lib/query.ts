import { firstValue } from "./first-value";

export type Query = Readonly<Record<string, string | undefined>>;
type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

const LONGEST_SEARCH = 100;

/** Adds the values that are set to an address. */
export function withQuery(path: string, query: Query = {}): string {
  const entries = Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]));
  return entries.length > 0 ? `${path}?${new URLSearchParams(entries)}` : path;
}

/** The value if it is one of the allowed ones. Anything else in the address is ignored. */
export function oneOf<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T | undefined {
  const first = firstValue(value);
  return allowed.find((item) => item === first);
}

/** The search text, or undefined if there is none: the API refuses an empty search. */
export const searchText = (params: SearchParams): string | undefined =>
  firstValue(params.q)?.trim().slice(0, LONGEST_SEARCH) || undefined;

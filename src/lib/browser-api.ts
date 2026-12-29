import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "@/generated/api";
import { goTo } from "./go-to";

export type Problem = components["schemas"]["Problem"];

/** An error answer from the API. */
export class ApiProblem extends Error {
  override name = "ApiProblem";
  constructor(readonly problem: Problem) {
    super(problem.title);
  }
}

const sendToLogin: Middleware = {
  onResponse: ({ response }) => {
    if (response.status !== 401) return;
    const { pathname, search } = window.location;
    goTo(`/login?notice=session_ended&returnTo=${encodeURIComponent(pathname + search)}`);
  },
};

const createBrowserApi = () => {
  const api = createClient<paths>({
    baseUrl: `${window.location.origin}/api/bff`,
    fetch: (request) => fetch(request),
  });
  api.use(sendToLogin);
  return api;
};

let shared: ReturnType<typeof createBrowserApi> | undefined;

/** Calls the API through this app's server, which adds the user's token. Browser only. */
export function browserApi() {
  return (shared ??= createBrowserApi());
}

/** Returns the data of an answer, or throws the problem the API reported. */
export async function dataOf<T>(answer: Promise<{ data?: { data: T }; error?: Problem }>): Promise<T> {
  const { data, error } = await answer;
  if (!data) throw error ? new ApiProblem(error) : new Error("The API sent an empty answer");
  return data.data;
}

type PageAnswer<T> = { data?: { data: T[]; meta: { next_cursor?: string | null } }; error?: Problem };

/** The same for one page of a list. */
export async function pageOf<T>(answer: Promise<PageAnswer<T>>) {
  const { data, error } = await answer;
  if (!data) throw error ? new ApiProblem(error) : new Error("The API sent an empty answer");
  return { items: data.data, nextCursor: data.meta.next_cursor ?? null };
}

/** Request parameters that say which organization a request is about. */
export const inOrganization = (id: string) => ({ header: { "X-Organization-Id": id } });

/** The same, for a change that must happen only once even if it is sent twice. */
export const onceInOrganization = (id: string, idempotencyKey: string) => ({
  header: { "X-Organization-Id": id, "Idempotency-Key": idempotencyKey },
});

/** "lines.0.unit_price_minor" becomes "Line 1, unit price". */
export function describeField(field: string): string {
  const words = field
    .replace(/^(line|charge)s[.[](\d+)\]?\.?/, (_, item: string, index: string) => `${item} ${Number(index) + 1}, `)
    .replace(/_(minor|bps|id)$/, "")
    .replaceAll("_", " ")
    .replace(/, $/, "");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const MESSAGES: Record<string, string> = {
  temporarily_unavailable: "The service is not available right now. Please try again in a moment.",
  stale_version: "Someone else changed this in the meantime. Close this window, open it again and check your change.",
  rate_limited: "Too many requests. Please wait a minute and try again.",
  email_not_verified: "Confirm your email address first, then try again.",
  untrusted_origin: "This request was blocked. Reload the page and try again.",
  unauthenticated: "Your session has ended. Please log in again.",
};

/** A sentence for the user, with a reference that support can look up. */
export function describeError(error: unknown): string {
  if (!(error instanceof ApiProblem)) return "There was a problem with the connection. Check it and try again.";
  const { code, detail, title, errors = [], trace_id: reference } = error.problem;
  const refused = errors.map(({ field, message }) => `${describeField(field)} ${message}`).join("; ");
  const text = refused ? `Check what you entered: ${refused}.` : (MESSAGES[code] ?? detail ?? title);
  return `${text} (Reference: ${reference})`;
}

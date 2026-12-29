import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { vi } from "vitest";

/** Stands in for the network. Reset it before each test. */
export const send = vi.fn<(request: Request) => Promise<Response>>();

export const answerWith = (data: unknown, status = 200) => send.mockResolvedValue(Response.json({ data }, { status }));

export const answerWithProblem = (status: number, code: string, extra: object = {}) =>
  send.mockResolvedValue(Response.json({ status, code, title: "x", trace_id: "trace-1", ...extra }, { status }));

/** The only request that was sent, in a form that is easy to compare. */
export async function sentRequest() {
  const [request, ...others] = send.mock.calls.map(([sent]) => sent);
  if (!request || others.length > 0) throw new Error(`Expected one request, saw ${send.mock.calls.length}`);
  return {
    call: `${request.method} ${new URL(request.url).pathname.replace("/api/bff", "")}`,
    organization: request.headers.get("x-organization-id"),
    /** Whether the API can recognize the same change sent twice */
    isOnce: request.headers.has("idempotency-key"),
    body: request.body ? ((await request.clone().json()) as unknown) : undefined,
  };
}

/** Like renderApp, and can show the element again with new data. */
export function renderAppAgain(element: ReactElement) {
  const client = new QueryClient();
  const wrap = (content: ReactElement) => <QueryClientProvider client={client}>{content}</QueryClientProvider>;
  const { rerender } = render(wrap(element));
  return { user: userEvent.setup(), rerender: (next: ReactElement) => rerender(wrap(next)) };
}

export const renderApp = (element: ReactElement) => renderAppAgain(element).user;

import "server-only";
import { randomUUID } from "node:crypto";

/** An error answer in the same RFC 9457 format the API uses. */
export function problem(status: number, code: string, title: string): Response {
  return new Response(
    JSON.stringify({ type: "about:blank", title, status, code, trace_id: randomUUID().replaceAll("-", "") }),
    { status, headers: { "content-type": "application/problem+json", "cache-control": "no-store" } },
  );
}

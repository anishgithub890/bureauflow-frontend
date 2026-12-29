import "server-only";
import { operations } from "@/generated/operations";
import { LoginServiceUnavailable } from "./oidc";
import { problem } from "./problem";
import { isTrustedMutation } from "./request-safety";

export const PROXY_PREFIX = "/api/bff";
export const MAX_BODY_BYTES = 1024 * 1024;
const TIMEOUT_MS = 15_000;
const REQUEST_HEADERS = ["accept", "content-type", "idempotency-key", "x-organization-id"];
const RESPONSE_HEADERS = ["content-type", "content-disposition", "retry-after"];
const UUID = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}";

const known = operations.map(({ method, path }) => ({
  method: method as string,
  pattern: new RegExp(`^${path.replaceAll(".", "\\.").replaceAll(/\{\w+\}/g, UUID)}$`),
}));

/** Tells whether the API contract contains this operation. Encoded or relative paths never match. */
export function isKnownOperation(method: string, path: string): boolean {
  return known.some((operation) => operation.method === method && operation.pattern.test(path));
}

type Dependencies = Readonly<{
  apiUrl: string;
  appUrl: string;
  getAccessToken: () => Promise<string | null>;
  send?: typeof fetch;
}>;

function pick(headers: Headers, names: readonly string[]): Headers {
  return new Headers(
    names.flatMap((name) => (headers.has(name) ? [[name, headers.get(name)!]] : [])) as [string, string][],
  );
}

/** Reads the body but gives up as soon as it is too large. */
async function readBody(request: Request): Promise<Uint8Array<ArrayBuffer> | "too-large" | undefined> {
  if (!request.body) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return "too-large";
    chunks.push(chunk);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/** Passes a browser request on to the Go API with the user's token. The API makes every decision. */
export async function forwardToApi(
  request: Request,
  { apiUrl, appUrl, getAccessToken, send = fetch }: Dependencies,
): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const path = pathname.slice(PROXY_PREFIX.length);
  if (!isKnownOperation(request.method, path)) return problem(404, "not_found", "Not found");
  if (request.method !== "GET" && !isTrustedMutation(request, appUrl)) {
    return problem(403, "untrusted_origin", "This request did not come from BureauFlow");
  }

  try {
    const token = await getAccessToken();
    if (!token) return problem(401, "unauthenticated", "Please log in again");
    const body = await readBody(request);
    if (body === "too-large") return problem(413, "payload_too_large", "The request is too large");

    const headers = pick(request.headers, REQUEST_HEADERS);
    headers.set("authorization", `Bearer ${token}`);
    const answer = await send(apiUrl + path + search, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answerHeaders = pick(answer.headers, RESPONSE_HEADERS);
    answerHeaders.set("cache-control", "no-store");
    return new Response(answer.body, { status: answer.status, headers: answerHeaders });
  } catch (error) {
    const source = error instanceof LoginServiceUnavailable ? "login service" : "API or session store";
    console.error(`proxy: ${source} unavailable:`, error instanceof Error ? error.message : "unknown error");
    return problem(503, "temporarily_unavailable", "The service is not available right now");
  }
}

import "server-only";
import createClient from "openapi-fetch";
import type { components, paths } from "@/generated/api";
import { ApiFailure, Unauthenticated } from "./api-errors";
import type { Probe } from "./sections";

const TIMEOUT_MS = 10_000;

export type Me = components["schemas"]["Me"];
export type Organization = components["schemas"]["Organization"];

type Options = Readonly<{ apiUrl: string; token: string; send?: (request: Request) => Promise<Response> }>;

/** Calls the Go API while a page renders on the server. */
export function createServerApi({ apiUrl, token, send = fetch }: Options) {
  const headers = { authorization: `Bearer ${token}` };
  const reach = async (request: Request) => {
    try {
      return await send(new Request(request, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) }));
    } catch (cause) {
      throw new ApiFailure("The API cannot be reached", { cause });
    }
  };
  const client = createClient<paths>({ baseUrl: apiUrl, headers, fetch: reach });

  const loadMe = async (): Promise<Me> => {
    const { data, response } = await client.GET("/me");
    if (response.status === 401) throw new Unauthenticated();
    if (!data) throw new ApiFailure(`GET /me answered ${response.status}`);
    return data.data;
  };

  const probe =
    (organizationId: string): Probe =>
    async (path) => {
      const response = await reach(
        new Request(`${apiUrl}${path}?limit=1`, { headers: { ...headers, "x-organization-id": organizationId } }),
      );
      // Read it to the end: Next.js may split the stream, and then cancel() would wait forever.
      await response.arrayBuffer();
      return response.status;
    };

  return { loadMe, probe };
}

export type ServerApi = ReturnType<typeof createServerApi>;

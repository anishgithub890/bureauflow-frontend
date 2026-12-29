import "server-only";
import createClient from "openapi-fetch";
import type { components, paths } from "@/generated/api";
import { ApiFailure, NotVisible, Unauthenticated } from "./api-errors";

const TIMEOUT_MS = 10_000;
const LARGEST_PAGE = 100;
const HIDDEN = [400, 403, 404];

export type Me = components["schemas"]["Me"];
export type Organization = components["schemas"]["Organization"];

export type Member = components["schemas"]["Member"];
export type Project = components["schemas"]["Project"];
export type OpenInvitation = components["schemas"]["Invitation"] & Readonly<{ isExpired: boolean }>;
export type ListPage<T> = Readonly<{ items: T[]; nextCursor: string | null }>;

type Answer<T> = Readonly<{ data?: T; response: Response }>;
type PageAnswer<T> = Answer<{ data: T[]; meta: { next_cursor?: string | null } }>;

/** Returns the body of a good answer and turns every other status into the right error. */
function bodyOf<T>(path: string, { data, response }: Answer<T>): T {
  if (data !== undefined) return data;
  if (response.status === 401) throw new Unauthenticated();
  const message = `GET ${path} answered ${response.status}`;
  throw HIDDEN.includes(response.status) ? new NotVisible(message) : new ApiFailure(message);
}

function pageOf<T>(path: string, answer: PageAnswer<T>): ListPage<T> {
  const { data, meta } = bodyOf(path, answer);
  return { items: data, nextCursor: meta.next_cursor ?? null };
}

/** Reads a list page by page, only as far as the caller needs. */
async function* everyItem<T>(load: (cursor?: string) => Promise<ListPage<T>>): AsyncGenerator<T> {
  let cursor: string | null | undefined;
  do {
    const page: ListPage<T> = await load(cursor ?? undefined);
    yield* page.items;
    cursor = page.nextCursor;
  } while (cursor);
}

type Options = Readonly<{ apiUrl: string; token: string; send?: (request: Request) => Promise<Response> }>;

const listParams = (organizationId: string, cursor?: string, limit?: number) => ({
  header: { "X-Organization-Id": organizationId },
  query: { cursor, limit },
});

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

  const loadMe = async (): Promise<Me> => bodyOf("/me", await client.GET("/me")).data;

  const listMembers = async (organizationId: string, cursor?: string, limit?: number) =>
    pageOf("/members", await client.GET("/members", { params: listParams(organizationId, cursor, limit) }));

  const listProjects = async (organizationId: string, cursor?: string, limit?: number) =>
    pageOf("/projects", await client.GET("/projects", { params: listParams(organizationId, cursor, limit) }));

  const loadProject = async (organizationId: string, id: string): Promise<Project> => {
    const params = { header: { "X-Organization-Id": organizationId }, path: { id } };
    return bodyOf("/projects/{id}", await client.GET("/projects/{id}", { params })).data;
  };

  const loadPermissions = async (organizationId: string): Promise<ReadonlySet<string>> => {
    const params = { header: { "X-Organization-Id": organizationId } };
    const { data } = bodyOf("/permissions", await client.GET("/permissions", { params }));
    return new Set(data.map(({ key }) => key));
  };

  const listOpenInvitations = async (organizationId: string): Promise<OpenInvitation[]> => {
    const load = async (cursor?: string) =>
      pageOf(
        "/invitations",
        await client.GET("/invitations", { params: listParams(organizationId, cursor, LARGEST_PAGE) }),
      );
    const now = Date.now();
    const all = await Array.fromAsync(everyItem(load));
    return all.map((invitation) => ({ ...invitation, isExpired: Date.parse(invitation.expires_at) <= now }));
  };

  const listActiveMembers = async (organizationId: string): Promise<Member[]> => {
    const all = await Array.fromAsync(everyItem((cursor) => listMembers(organizationId, cursor, LARGEST_PAGE)));
    return all.filter(({ status }) => status === "ACTIVE");
  };

  const listSites = async (organizationId: string, projectId: string) => {
    const params = { header: { "X-Organization-Id": organizationId }, query: { project_id: projectId } };
    return bodyOf("/sites", await client.GET("/sites", { params })).data;
  };

  const listCostCategories = async (organizationId: string) => {
    const params = { header: { "X-Organization-Id": organizationId } };
    return bodyOf("/cost-categories", await client.GET("/cost-categories", { params })).data;
  };

  return {
    loadMe,
    loadPermissions,
    listMembers,
    listActiveMembers,
    listOpenInvitations,
    listProjects,
    loadProject,
    listSites,
    listCostCategories,
  };
}

export type ServerApi = ReturnType<typeof createServerApi>;

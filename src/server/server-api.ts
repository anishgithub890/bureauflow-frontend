import "server-only";
import createClient from "openapi-fetch";
import type { components, paths } from "@/generated/api";
import { createActivityReads } from "./activity-reads";
import { bodyOf, everyItem, LARGEST_PAGE, organizationHeader, pageOf } from "./answers";
import { ApiFailure } from "./api-errors";
import { createPurchasingReads } from "./purchasing-reads";

const TIMEOUT_MS = 10_000;

export type Me = components["schemas"]["Me"];
export type Organization = components["schemas"]["Organization"];

export type Member = components["schemas"]["Member"];
export type Project = components["schemas"]["Project"];
export type OpenInvitation = components["schemas"]["Invitation"] & Readonly<{ isExpired: boolean }>;

type Options = Readonly<{ apiUrl: string; token: string; send?: (request: Request) => Promise<Response> }>;

const listParams = (organizationId: string, cursor?: string, limit?: number) => ({
  ...organizationHeader(organizationId),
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
    const params = { ...organizationHeader(organizationId), path: { id } };
    return bodyOf("/projects/{id}", await client.GET("/projects/{id}", { params })).data;
  };

  const loadPermissions = async (organizationId: string): Promise<ReadonlySet<string>> => {
    const params = organizationHeader(organizationId);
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

  const listAllProjects = (organizationId: string): Promise<Project[]> =>
    Array.fromAsync(everyItem((cursor) => listProjects(organizationId, cursor, LARGEST_PAGE)));

  const loadOrganizationDetails = async (organizationId: string) => {
    const params = organizationHeader(organizationId);
    return bodyOf("/organization", await client.GET("/organization", { params })).data;
  };

  const listSites = async (organizationId: string, projectId: string) => {
    const params = { ...organizationHeader(organizationId), query: { project_id: projectId } };
    return bodyOf("/sites", await client.GET("/sites", { params })).data;
  };

  const listCostCategories = async (organizationId: string) => {
    const params = organizationHeader(organizationId);
    return bodyOf("/cost-categories", await client.GET("/cost-categories", { params })).data;
  };

  return {
    ...createPurchasingReads(client),
    ...createActivityReads(client),
    loadMe,
    loadPermissions,
    listMembers,
    listActiveMembers,
    listOpenInvitations,
    listProjects,
    listAllProjects,
    loadOrganizationDetails,
    loadProject,
    listSites,
    listCostCategories,
  };
}

export type ServerApi = ReturnType<typeof createServerApi>;

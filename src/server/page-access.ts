import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { SectionKey } from "@/lib/sections";
import { Unauthenticated } from "./api-errors";
import { SESSION_COOKIE } from "./cookies";
import { PAGE_PATH_HEADER } from "./content-security-policy";
import { getRuntime } from "./runtime";
import { canOpenSection, findVisibleSections } from "./sections";
import { createServerApi, type ServerApi } from "./server-api";

const currentApi = cache(async (): Promise<ServerApi | null> => {
  const { auth, config } = getRuntime();
  const token = await auth.getAccessToken((await cookies()).get(SESSION_COOKIE)?.value);
  return token ? createServerApi({ apiUrl: config.apiUrl, token }) : null;
});

async function goToLogin(notice: string): Promise<never> {
  const path = (await headers()).get(PAGE_PATH_HEADER) ?? "/";
  redirect(`/login?${notice}returnTo=${encodeURIComponent(path)}`);
}

/** Runs a request for the current user, or sends them to the login page and back here afterwards. */
async function asUser<T>(work: (api: ServerApi) => Promise<T>): Promise<T> {
  const api = await currentApi();
  if (!api) return goToLogin("");
  try {
    return await work(api);
  } catch (error) {
    if (!(error instanceof Unauthenticated)) throw error;
    // The notice also stops the login page from sending a session the API rejects straight back.
    return goToLogin("notice=session_ended&");
  }
}

export const isLoggedIn = async (): Promise<boolean> => (await currentApi()) !== null;

export const requireMe = cache(() => asUser((api) => api.loadMe()));

/** The organization in the page's address, or "not found" if the user does not belong to it. */
export const requireOrganization = cache(async (slug: string) => {
  const me = await requireMe();
  return me.organizations.find((organization) => organization.slug === slug) ?? notFound();
});

export const loadVisibleSections = cache((organizationId: string) =>
  asUser((api) => findVisibleSections(api.probe(organizationId))),
);

export async function requireSection(organizationId: string, section: SectionKey): Promise<void> {
  if (!(await asUser((api) => canOpenSection(api.probe(organizationId), section)))) notFound();
}

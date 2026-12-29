import "server-only";
import { SECTION_KEYS, SECTIONS, type SectionKey } from "@/lib/sections";
import { ApiFailure, Unauthenticated } from "./api-errors";

type ProbePath = (typeof SECTIONS)[SectionKey]["probe"];

/** Asks the API for one list and returns the status code. */
export type Probe = (path: ProbePath) => Promise<number>;

/**
 * Tells whether the user may open a section. The API has no endpoint for a member's own
 * permissions yet, so this reads the section's list and sees whether it is forbidden.
 * This only decides what to show: the API checks every request itself.
 */
export async function canOpenSection(probe: Probe, section: SectionKey): Promise<boolean> {
  const status = await probe(SECTIONS[section].probe);
  if (status === 200) return true;
  if (status === 403) return false;
  if (status === 401) throw new Unauthenticated();
  throw new ApiFailure(`Checking access to ${section} answered ${status}`);
}

/** The sections this user may open, in menu order. */
export async function findVisibleSections(probe: Probe): Promise<SectionKey[]> {
  const allowed = await Promise.all(SECTION_KEYS.map((section) => canOpenSection(probe, section)));
  return SECTION_KEYS.filter((_, index) => allowed[index]);
}

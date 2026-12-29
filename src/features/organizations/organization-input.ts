import { z } from "zod";

const MAX_SLUG_LENGTH = 63;

/** The same limits as OrganizationCreate in the API contract, checked early for quick feedback. */
export const organizationInput = z.object({
  name: z.string().trim().min(1, "Enter your company's name.").max(200, "Use at most 200 characters."),
  slug: z
    .string()
    .min(3, "Use at least 3 characters.")
    .max(MAX_SLUG_LENGTH, `Use at most ${MAX_SLUG_LENGTH} characters.`)
    .regex(/^[a-z0-9](-?[a-z0-9])+$/, "Use lowercase letters, numbers and single hyphens between them."),
});

export type OrganizationInput = z.infer<typeof organizationInput>;

/** Turns a company name into a short name. Empty if the name has no Latin letters or digits. */
export function suggestSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-$/, "");
}

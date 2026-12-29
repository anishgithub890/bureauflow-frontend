import { z } from "zod";

const name = (longest: number) =>
  z.string().trim().min(1, "Enter a name.").max(longest, `Use at most ${longest} characters.`);

/** The same limits as the API contract, checked early for quick feedback. */
export const projectInput = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{0,29}$/, "Use 1 to 30 letters, numbers and hyphens. Start with a letter or number."),
  name: name(200),
});

export const nameInput = projectInput.pick({ name: true });

export const siteInput = z.object({
  name: name(200),
  address: z.string().trim().max(500, "Use at most 500 characters."),
  isActive: z.boolean(),
});

export const categoryInput = z.object({ name: name(100), isActive: z.boolean() });

type Setup = Readonly<{ activeProjects: readonly unknown[]; activeCategories: readonly unknown[] }>;

/** Says what an administrator must add before anyone can plan or request something, or undefined if all is ready. */
export function missingSetup({ activeProjects, activeCategories }: Setup): string | undefined {
  const missing = [
    activeProjects.length === 0 && "an active project that you are assigned to",
    activeCategories.length === 0 && "a cost category, such as Electrical",
  ].filter(Boolean);
  if (missing.length === 0) return undefined;
  return `You need ${missing.join(" and ")}. Ask an administrator to add it under Projects.`;
}

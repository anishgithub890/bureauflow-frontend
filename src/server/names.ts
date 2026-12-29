import "server-only";
import { cache } from "react";
import { loadForPage } from "./page-access";

const UNKNOWN = "Unknown";

/** Projects and cost categories, whose names the API leaves out of other documents. */
export const loadNames = cache(async (organizationId: string) => {
  const [projects, categories] = await Promise.all([
    loadForPage((api) => api.listAllProjects(organizationId)),
    loadForPage((api) => api.listCostCategories(organizationId)),
  ]);
  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  return {
    projects,
    projectOf: (id: string) => projectNames.get(id) ?? UNKNOWN,
    categoryOf: (id: string) => categoryNames.get(id) ?? UNKNOWN,
    /** Every project, for filters */
    projectOptions: projects.map(({ id, name }) => ({ value: id, label: name })),
    /** What new documents may use */
    activeProjects: projects
      .filter(({ status }) => status === "ACTIVE")
      .map(({ id, name }) => ({ value: id, label: name })),
    activeCategories: categories.filter((item) => item.is_active).map(({ id, name }) => ({ value: id, label: name })),
  };
});

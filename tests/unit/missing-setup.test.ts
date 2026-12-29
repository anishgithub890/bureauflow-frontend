import { expect, test } from "vitest";
import { missingSetup } from "@/lib/missing-setup";

test("says what is missing before anything can be requested", () => {
  expect(missingSetup({ activeProjects: [1], activeCategories: [1] })).toBeUndefined();
  expect(missingSetup({ activeProjects: [], activeCategories: [1] })).toMatch(/active project.*Ask an administrator/);
  expect(missingSetup({ activeProjects: [], activeCategories: [] })).toMatch(/project.* and a cost category/);
});

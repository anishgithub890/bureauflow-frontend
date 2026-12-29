import { expect, test } from "vitest";
import { categoryInput, projectInput, siteInput } from "@/features/projects/project-input";

test("a project code is written in capitals", () => {
  expect(projectInput.parse({ code: " p-01 ", name: " Tower " })).toEqual({ code: "P-01", name: "Tower" });
});

test.each(["", "-A", "A B", "A".repeat(31)])("the code %j is refused", (code) => {
  expect(projectInput.safeParse({ code, name: "Tower" }).success).toBe(false);
});

test("names must not be blank", () => {
  expect(projectInput.safeParse({ code: "A", name: "  " }).success).toBe(false);
  expect(siteInput.safeParse({ name: " ", address: "", isActive: true }).success).toBe(false);
  expect(categoryInput.safeParse({ name: " ", isActive: true }).success).toBe(false);
});

test("an address is optional", () => {
  expect(siteInput.safeParse({ name: "Gate 1", address: "", isActive: true }).success).toBe(true);
});

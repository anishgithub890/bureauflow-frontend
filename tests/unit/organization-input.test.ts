import { describe, expect, test } from "vitest";
import { organizationInput, suggestSlug } from "@/features/organizations/organization-input";

describe("suggestSlug", () => {
  test.each([
    ["Al Noor Trading L.L.C.", "al-noor-trading-l-l-c"],
    ["  Café & Co  ", "cafe-co"],
    ["شركة النور", ""],
    ["a".repeat(80), "a".repeat(63)],
    [`${"a".repeat(62)} b`, "a".repeat(62)],
  ])("turns %j into %j", (name, slug) => expect(suggestSlug(name)).toBe(slug));
});

describe("organizationInput", () => {
  test("trims the name", () => {
    expect(organizationInput.parse({ name: " Acme ", slug: "acme" })).toEqual({ name: "Acme", slug: "acme" });
  });

  test.each(["ab", "Acme", "a--b", "-abc", "abc-", "a b c", "a".repeat(64)])("refuses the short name %j", (slug) => {
    expect(organizationInput.safeParse({ name: "Acme", slug }).success).toBe(false);
  });

  test("refuses an empty name", () => {
    expect(organizationInput.safeParse({ name: "  ", slug: "acme" }).success).toBe(false);
  });
});

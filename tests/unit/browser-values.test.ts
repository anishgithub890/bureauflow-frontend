import { expect, test } from "vitest";
import { dataOf } from "@/lib/browser-api";
import { firstValue } from "@/lib/first-value";

test("a repeated query parameter counts once", () => {
  expect([firstValue(["a", "b"]), firstValue("a"), firstValue(undefined)]).toEqual(["a", "a", undefined]);
});

test("an answer without data or problem is still an error", async () => {
  await expect(dataOf(Promise.resolve({}))).rejects.toThrow("empty answer");
});

import { expect, test } from "vitest";
import { amount, date, optionalDate, optionalText, percent, quantity, requiredText } from "@/lib/form-values";
import { describeField } from "@/lib/browser-api";
import { today } from "@/lib/dates";

test("fields turn what people type into what the API expects", () => {
  expect(amount().parse("1,000.50")).toBe(100050);
  expect(amount({ canBeZero: true }).parse("0")).toBe(0);
  expect(percent.parse("5")).toBe(500);
  expect(quantity().parse(" 2.5 ")).toBe("2.5");
  expect(quantity({ canBeEmpty: true }).parse("")).toBe("0");
  expect(requiredText(5).parse(" ab ")).toBe("ab");
  expect(optionalText(5).parse("")).toBe("");
  expect(optionalDate.parse("")).toBeUndefined();
  expect(date.parse("2027-01-31")).toBe("2027-01-31");
});

test.each([
  [amount(), "0", "Enter an amount above zero"],
  [amount(), "x", "Enter an amount"],
  [percent, "101", "Enter a percentage"],
  [quantity(), "0", "above zero"],
  [quantity(), "1.2345", "three decimals"],
  [requiredText(5), " ", "Fill this in"],
  [requiredText(5), "abcdef", "at most 5"],
  [date, "", "Choose a date"],
])("explains a wrong value (%#)", (schema, value, message) => {
  const result = schema.safeParse(value);
  expect(result.error?.issues[0]?.message).toContain(message);
});

test("names the field of an API error in plain words", () => {
  expect(describeField("lines.0.unit_price_minor")).toBe("Line 1, unit price");
  expect(describeField("lines[2].quantity")).toBe("Line 3, quantity");
  expect(describeField("charges.1.description")).toBe("Charge 2, description");
  expect(describeField("supplier_id")).toBe("Supplier");
  expect(describeField("lines")).toBe("Lines");
});

test("today is the day in the organization's time zone", () => {
  expect(today(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01");
});

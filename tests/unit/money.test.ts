import { describe, expect, test } from "vitest";
import { formatMoney, formatPercent, lineTotals, parseMoney, parsePercent, toDecimal } from "@/lib/money";
import { formatQuantity, parseQuantity } from "@/lib/quantity";

describe("money", () => {
  test.each([
    [0, "AED 0.00"],
    [5, "AED 0.05"],
    [123450, "AED 1,234.50"],
    [-300000, "-AED 3,000.00"],
    [Number.MAX_SAFE_INTEGER, "AED 90,071,992,547,409.91"],
  ])("shows %i fils as %s", (minor, text) => expect(formatMoney(minor)).toBe(text));

  test.each([
    ["50", 5000],
    ["50.5", 5050],
    [" 1,234.56 ", 123456],
    ["0.07", 7],
    ["1.15", 115],
  ])("reads %s", (text, minor) => expect(parseMoney(text)).toBe(minor));

  test.each(["", "abc", "1.234", "1,50", "12,34.00", "-5", "1e3", "99999999999999999"])("refuses %s", (text) =>
    expect(parseMoney(text)).toBeNull(),
  );

  test("fills an input with the amount it was read from", () => {
    expect(toDecimal(123450)).toBe("1234.50");
    expect(parseMoney(toDecimal(123450))).toBe(123450);
  });

  test("reads and shows tax rates", () => {
    expect(["5", "5.25", "0", "100", "101", "5.255", "x"].map(parsePercent)).toEqual([
      500,
      525,
      0,
      10000,
      null,
      null,
      null,
    ]);
    expect([500, 525, 0].map(formatPercent)).toEqual(["5%", "5.25%", "0%"]);
  });
});

describe("quantity", () => {
  test("reads up to three decimals and refuses the rest", () => {
    expect(["100", "0.5", "1.125", "0", "1.1234", "-1", "", "123456789012"].map(parseQuantity)).toEqual([
      "100",
      "0.5",
      "1.125",
      "0",
      null,
      null,
      null,
      null,
    ]);
  });

  test("shows no needless zeros", () => {
    expect(["100.000", "1250.500", "0.125"].map(formatQuantity)).toEqual(["100", "1,250.5", "0.125"]);
  });
});

describe("line totals", () => {
  test("rounds like the API: halves up, net first, then tax", () => {
    expect(lineTotals("100", 5000, 500)).toEqual({ net: 500000, tax: 25000, gross: 525000 });
    expect(lineTotals("0.5", 1, 0)).toEqual({ net: 1, tax: 0, gross: 1 });
    expect(lineTotals("1", 10, 500)).toEqual({ net: 10, tax: 1, gross: 11 });
  });

  test("gives nothing when the result is too large", () => {
    expect(lineTotals("99999999999", Number.MAX_SAFE_INTEGER, 0)).toBeNull();
  });
});

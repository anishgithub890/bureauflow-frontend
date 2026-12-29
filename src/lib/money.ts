import { toThousandths } from "./quantity";

// Amounts are whole fils. Everything here works on digits, so no amount is ever rounded by accident.
const PLAIN = /^\d{1,14}(\.\d{1,2})?$/;
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
const FULL_RATE = 10_000;

const format = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123450 becomes "1234.50", ready for a text field. */
export function toDecimal(minor: number): string {
  const digits = String(Math.abs(minor)).padStart(3, "0");
  return `${minor < 0 ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/** 123450 becomes "AED 1,234.50". */
export function formatMoney(minor: number): string {
  const text = format.format(toDecimal(Math.abs(minor)) as `${number}`);
  return `${minor < 0 ? "-" : ""}AED ${text}`;
}

function toHundredths(text: string): number {
  const [whole, fraction = ""] = text.split(".");
  return Number(whole! + fraction.padEnd(2, "0"));
}

/** Reads an amount in dirhams, or returns null. "1,50" is refused, because it could mean 1.50 or 150. */
export function parseMoney(text: string): number | null {
  const value = text.trim();
  if (!PLAIN.test(value) && !GROUPED.test(value)) return null;
  const minor = toHundredths(value.replaceAll(",", ""));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Reads a percentage as basis points: "5" is 500. */
export function parsePercent(text: string): number | null {
  const value = text.trim();
  if (!PLAIN.test(value)) return null;
  const rate = toHundredths(value);
  return rate <= FULL_RATE ? rate : null;
}

/** 525 becomes "5.25", ready for a text field. */
export const plainPercent = (basisPoints: number): string => String(basisPoints / 100);

export const formatPercent = (basisPoints: number): string => `${plainPercent(basisPoints)}%`;

export type Totals = Readonly<{ net: number; tax: number; gross: number }>;

const divideHalfUp = (value: bigint, by: bigint) => (value * 2n + by) / (by * 2n);

/** The API's own rounding, for a preview while typing. The API always calculates the real totals. */
export function lineTotals(quantity: string, unitPrice: number, basisPoints: number): Totals | null {
  const net = divideHalfUp(BigInt(toThousandths(quantity)) * BigInt(unitPrice), 1000n);
  const tax = divideHalfUp(net * BigInt(basisPoints), BigInt(FULL_RATE));
  const totals = { net: Number(net), tax: Number(tax), gross: Number(net + tax) };
  return Number.isSafeInteger(totals.gross) ? totals : null;
}

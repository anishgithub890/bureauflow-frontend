const QUANTITY = /^\d{1,11}(\.\d{1,3})?$/;
const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

/** Reads a quantity with up to three decimals, or returns null. It stays text, as in the API. */
export function parseQuantity(text: string): string | null {
  const value = text.trim();
  return QUANTITY.test(value) ? value : null;
}

/** A whole number that can be compared and added exactly. */
export function toThousandths(quantity: string): number {
  const [whole, fraction = ""] = quantity.split(".");
  return Number(whole! + fraction.padEnd(3, "0"));
}

export const fromThousandths = (value: number): string => String(value / 1000);

/** "100.000" becomes "100", ready for a text field. */
export const plainQuantity = (quantity: string): string => fromThousandths(toThousandths(quantity));

/** "1250.500" becomes "1,250.5". */
export const formatQuantity = (quantity: string): string => format.format(quantity as `${number}`);

/** What is left of a quantity, never less than zero. */
export function remaining(quantity: string, ...taken: readonly string[]): string {
  const left = taken.reduce((sum, item) => sum - toThousandths(item), toThousandths(quantity));
  return fromThousandths(Math.max(left, 0));
}

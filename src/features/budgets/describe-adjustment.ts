import { formatMoney } from "@/lib/money";

export const describeAdjustment = (amountMinor: number): string =>
  `${amountMinor < 0 ? "Decrease" : "Increase"} of ${formatMoney(Math.abs(amountMinor))}`;

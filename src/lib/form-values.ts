import { z } from "zod";
import { today } from "./dates";
import { parseMoney, parsePercent } from "./money";
import { parseQuantity, toThousandths } from "./quantity";

// Form fields hold text. These schemas check it and turn it into what the API expects.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function readAs<T>(read: (text: string) => T | null, message: string) {
  return z.string().transform((text, context) => {
    const value = read(text);
    if (value !== null) return value;
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  });
}

export const amount = ({ canBeZero = false } = {}) =>
  readAs(parseMoney, "Enter an amount such as 1250.50.").refine(
    (value) => canBeZero || value > 0,
    "Enter an amount above zero.",
  );

export const percent = readAs(parsePercent, "Enter a percentage from 0 to 100.");

export const quantity = ({ canBeEmpty = false } = {}) =>
  readAs(
    (text) => (canBeEmpty && !text.trim() ? "0" : parseQuantity(text)),
    "Enter a number with at most three decimals.",
  ).refine((value) => canBeEmpty || toThousandths(value) > 0, "Enter a number above zero.");

export const optionalText = (longest: number) => z.string().trim().max(longest, `Use at most ${longest} characters.`);

export const requiredText = (longest: number) => optionalText(longest).min(1, "Fill this in.");

export const choice = z.string().min(1, "Choose one.");

export const date = z.string().regex(ISO_DATE, "Choose a date.");

/** A day on which something happened already. */
export const pastDate = date.refine((day) => day <= today(), "This day is in the future.");

/** An empty field means "no date". */
export const optionalDate = z
  .literal("")
  .transform(() => undefined)
  .or(date);

export const reasonInput = z.object({ reason: requiredText(1000) });

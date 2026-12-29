import { z } from "zod";
import type { Schema } from "@/lib/api-types";
import { amount, date, optionalDate, optionalText, percent, quantity, requiredText } from "@/lib/form-values";
import { plainPercent, toDecimal } from "@/lib/money";
import { plainQuantity, remaining, toThousandths } from "@/lib/quantity";

const isSomething = (value: string) => toThousandths(value) > 0;

/** The same limits as the API contract, checked early for quick feedback. */
export const invoiceInput = z.object({
  supplierNumber: requiredText(100),
  invoiceDate: date,
  dueDate: optionalDate,
  net: amount({ canBeZero: true }),
  tax: amount({ canBeZero: true }),
  gross: amount({ canBeZero: true }),
  lines: z
    .array(
      z.object({
        orderLineId: z.string(),
        quantity: quantity({ canBeEmpty: true }),
        unit: optionalText(30).min(1, "Fill this in."),
        unitPrice: amount({ canBeZero: true }),
        taxRate: percent,
      }),
    )
    .refine((lines) => lines.some((line) => isSomething(line.quantity)), "Enter the quantity of at least one item."),
});

export type InvoiceFields = z.input<typeof invoiceInput>;
export type InvoiceValues = z.output<typeof invoiceInput>;

/**
 * A new invoice starts with the goods that were delivered but not invoiced, at the price of the order.
 * The printed totals stay empty: typing them is the check against the paper.
 */
export function fieldsOf(order: Schema<"PurchaseOrder">, invoice?: Schema<"Invoice">): InvoiceFields {
  const saved = new Map(invoice?.lines.map((line) => [line.purchase_order_line_id, line]));
  return {
    supplierNumber: invoice?.supplier_number ?? "",
    invoiceDate: invoice?.invoice_date ?? "",
    dueDate: invoice?.due_date ?? "",
    net: invoice ? toDecimal(invoice.stated_net_minor) : "",
    tax: invoice ? toDecimal(invoice.stated_tax_minor) : "",
    gross: invoice ? toDecimal(invoice.stated_gross_minor) : "",
    lines: order.lines.map((ordered) => {
      const line = saved.get(ordered.id);
      const suggestion = invoice ? "0" : remaining(ordered.accepted_quantity, ordered.invoiced_quantity);
      const known = line ? plainQuantity(line.quantity) : suggestion;
      const { unit, unit_price_minor: price, tax_rate_bps: rate } = line ?? ordered;
      return {
        orderLineId: ordered.id,
        quantity: isSomething(known) ? known : "",
        unit,
        unitPrice: toDecimal(price),
        taxRate: plainPercent(rate),
      };
    }),
  };
}

export const bodyOf = (values: InvoiceValues) => ({
  supplier_number: values.supplierNumber,
  invoice_date: values.invoiceDate,
  stated_net_minor: values.net,
  stated_tax_minor: values.tax,
  stated_gross_minor: values.gross,
  lines: values.lines
    .filter((line) => isSomething(line.quantity))
    .map((line) => ({
      purchase_order_line_id: line.orderLineId,
      quantity: line.quantity,
      unit: line.unit,
      unit_price_minor: line.unitPrice,
      tax_rate_bps: line.taxRate,
    })),
});

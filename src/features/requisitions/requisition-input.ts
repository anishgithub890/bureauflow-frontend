import { z } from "zod";
import type { Schema } from "@/lib/api-types";
import { amount, choice, date, percent, quantity, requiredText } from "@/lib/form-values";
import { formatPercent, toDecimal } from "@/lib/money";

const MOST_LINES = 200;
const USUAL_VAT = "5";

const lineInput = z.object({
  description: requiredText(500),
  quantity: quantity(),
  unit: requiredText(20),
  unitPrice: amount(),
  taxRate: percent,
});

/** The same limits as the API contract, checked early for quick feedback. */
export const requisitionInput = z.object({
  projectId: choice,
  siteId: z.string(),
  categoryId: choice,
  requiredDate: date,
  justification: requiredText(2000),
  lines: z.array(lineInput).min(1).max(MOST_LINES),
});

export type RequisitionFields = z.input<typeof requisitionInput>;
export type RequisitionValues = z.output<typeof requisitionInput>;

export const EMPTY_LINE = { description: "", quantity: "", unit: "", unitPrice: "", taxRate: USUAL_VAT };

/** Removes needless zeros: "100.000" is shown as "100" in a field. */
export const plainQuantity = (value: string): string => (value.includes(".") ? value.replace(/\.?0+$/, "") : value);
export const plainPercent = (basisPoints: number): string => formatPercent(basisPoints).slice(0, -1);

export function fieldsOf(requisition?: Schema<"Requisition">): RequisitionFields {
  const lines = requisition?.lines.map((line) => ({
    description: line.description,
    quantity: plainQuantity(line.quantity),
    unit: line.unit,
    unitPrice: toDecimal(line.unit_price_minor),
    taxRate: plainPercent(line.tax_rate_bps),
  }));
  return {
    projectId: requisition?.project_id ?? "",
    siteId: requisition?.site_id ?? "",
    categoryId: requisition?.cost_category_id ?? "",
    requiredDate: requisition?.required_date ?? "",
    justification: requisition?.justification ?? "",
    lines: lines?.length ? lines : [EMPTY_LINE],
  };
}

export function bodyOf(values: RequisitionValues) {
  return {
    project_id: values.projectId,
    cost_category_id: values.categoryId,
    required_date: values.requiredDate,
    justification: values.justification,
    lines: values.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unit: line.unit,
      unit_price_minor: line.unitPrice,
      tax_rate_bps: line.taxRate,
    })),
  };
}

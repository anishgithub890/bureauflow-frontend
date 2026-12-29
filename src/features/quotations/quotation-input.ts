import { z } from "zod";
import type { Schema } from "@/lib/api-types";
import { amount, choice, optionalDate, optionalText, percent, requiredText } from "@/lib/form-values";
import { plainPercent, toDecimal } from "@/lib/money";

export const MOST_CHARGES = 5;
const USUAL_VAT = "5";

/** The same limits as the API contract, checked early for quick feedback. */
export const quotationInput = z.object({
  supplierId: choice,
  reference: optionalText(100),
  validUntil: optionalDate,
  deliveryDate: optionalDate,
  terms: optionalText(2000),
  lines: z.array(
    z.object({
      requestedLineId: z.string(),
      description: optionalText(500),
      /** Empty while the supplier has not given a price */
      unitPrice: z
        .literal("")
        .transform(() => null)
        .or(amount()),
      taxRate: percent,
    }),
  ),
  charges: z
    .array(z.object({ description: requiredText(500), unitPrice: amount(), taxRate: percent }))
    .max(MOST_CHARGES),
});

export type QuotationFields = z.input<typeof quotationInput>;
export type QuotationValues = z.output<typeof quotationInput>;

export const EMPTY_CHARGE = { description: "", unitPrice: "", taxRate: USUAL_VAT };

export function fieldsOf(
  requestedLines: readonly Schema<"RequisitionLine">[],
  quotation?: Schema<"Quotation">,
): QuotationFields {
  const offered = new Map(quotation?.lines.map((line) => [line.requisition_line_id, line]));
  return {
    supplierId: quotation?.supplier.id ?? "",
    reference: quotation?.reference ?? "",
    validUntil: quotation?.valid_until ?? "",
    deliveryDate: quotation?.delivery_date ?? "",
    terms: quotation?.terms ?? "",
    lines: requestedLines.map(({ id }) => {
      const line = offered.get(id);
      return {
        requestedLineId: id,
        description: line?.description ?? "",
        unitPrice: line ? toDecimal(line.unit_price_minor) : "",
        taxRate: line ? plainPercent(line.tax_rate_bps) : USUAL_VAT,
      };
    }),
    charges: (quotation?.lines ?? [])
      .filter(({ kind }) => kind === "CHARGE")
      .map((line) => ({
        description: line.description,
        unitPrice: toDecimal(line.unit_price_minor),
        taxRate: plainPercent(line.tax_rate_bps),
      })),
  };
}

/** Lines and charges replace what is saved. Lines without a price are left out: a draft may be incomplete. */
export const bodyOf = (values: QuotationValues) => ({
  supplier_id: values.supplierId,
  reference: values.reference,
  terms: values.terms,
  lines: values.lines.flatMap(({ requestedLineId, description, unitPrice, taxRate }) =>
    unitPrice === null
      ? []
      : [
          {
            requisition_line_id: requestedLineId,
            description: description || undefined,
            unit_price_minor: unitPrice,
            tax_rate_bps: taxRate,
          },
        ],
  ),
  charges: values.charges.map(({ description, unitPrice, taxRate }) => ({
    description,
    unit_price_minor: unitPrice,
    tax_rate_bps: taxRate,
  })),
});

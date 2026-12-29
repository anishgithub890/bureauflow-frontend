import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { LineGroup } from "@/components/line-group";
import { PriceFields } from "@/components/price-fields";
import { addTotals, LineTotal, TotalsSummary, typedTotals } from "@/components/totals";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { formatQuantity } from "@/lib/quantity";
import { EMPTY_CHARGE, MOST_CHARGES, type QuotationFields, type QuotationValues } from "./quotation-input";

type Props = Readonly<{
  form: UseFormReturn<QuotationFields, unknown, QuotationValues>;
  requestedLines: readonly Schema<"RequisitionLine">[];
}>;

/** A price for each requested line, and extra charges such as delivery. */
export function QuotationLines({ form, requestedLines }: Props) {
  const charges = useFieldArray({ control: form.control, name: "charges" });
  const typed = useWatch({ control: form.control });
  const { errors } = form.formState;
  const lineTotals = requestedLines.map(({ quantity }, index) => typedTotals({ quantity, ...typed.lines?.[index] }));
  const chargeTotals = charges.fields.map((_, index) => typedTotals({ quantity: "1", ...typed.charges?.[index] }));
  return (
    <div className="grid gap-4">
      {requestedLines.map((requested, index) => (
        <LineGroup key={requested.id} legend={`Line ${index + 1}`}>
          <p>
            {requested.description}, {formatQuantity(requested.quantity)} {requested.unit}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <FormField
              id={`line-${index}-description`}
              label="Supplier's description (optional)"
              error={errors.lines?.[index]?.description?.message}
              {...form.register(`lines.${index}.description`)}
            />
            <PriceFields
              id={`line-${index}`}
              price={form.register(`lines.${index}.unitPrice`)}
              priceError={errors.lines?.[index]?.unitPrice?.message}
              taxRate={form.register(`lines.${index}.taxRate`)}
              taxRateError={errors.lines?.[index]?.taxRate?.message}
            />
          </div>
          <LineTotal totals={lineTotals[index] ?? null} />
        </LineGroup>
      ))}
      {charges.fields.map((field, index) => (
        <LineGroup key={field.id} legend={`Charge ${index + 1}`} onRemove={() => charges.remove(index)}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <FormField
              id={`charge-${index}-description`}
              label="Description"
              placeholder="Delivery"
              error={errors.charges?.[index]?.description?.message}
              {...form.register(`charges.${index}.description`)}
            />
            <PriceFields
              id={`charge-${index}`}
              priceLabel="Price (AED)"
              price={form.register(`charges.${index}.unitPrice`)}
              priceError={errors.charges?.[index]?.unitPrice?.message}
              taxRate={form.register(`charges.${index}.taxRate`)}
              taxRateError={errors.charges?.[index]?.taxRate?.message}
            />
          </div>
        </LineGroup>
      ))}
      {charges.fields.length < MOST_CHARGES && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => charges.append(EMPTY_CHARGE)}
        >
          Add charge
        </Button>
      )}
      <TotalsSummary totals={addTotals([...lineTotals, ...chargeTotals])} />
    </div>
  );
}

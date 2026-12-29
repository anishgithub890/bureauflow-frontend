import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { LineGroup } from "@/components/line-group";
import { NumberField, PriceFields } from "@/components/price-fields";
import { addTotals, LineTotal, TotalsSummary, typedTotals } from "@/components/totals";
import { Button } from "@/components/ui/button";
import { EMPTY_LINE, type RequisitionFields, type RequisitionValues } from "./requisition-input";

type Props = Readonly<{ form: UseFormReturn<RequisitionFields, unknown, RequisitionValues> }>;

/** The things to buy, with a total that follows what is typed. */
export function RequisitionLines({ form }: Props) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "lines" });
  const totals = useWatch({ control: form.control, name: "lines" }).map(typedTotals);
  return (
    <div className="grid gap-4">
      {fields.map((field, index) => {
        const id = `line-${index}`;
        const errors = form.formState.errors.lines?.[index];
        return (
          <LineGroup
            key={field.id}
            legend={`Line ${index + 1}`}
            onRemove={fields.length > 1 ? () => remove(index) : undefined}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
              <FormField
                id={`${id}-description`}
                label="Description"
                error={errors?.description?.message}
                {...form.register(`lines.${index}.description`)}
              />
              <NumberField
                id={`${id}-quantity`}
                label="Quantity"
                error={errors?.quantity?.message}
                {...form.register(`lines.${index}.quantity`)}
              />
              <FormField
                id={`${id}-unit`}
                label="Unit"
                placeholder="pcs, m, kg"
                error={errors?.unit?.message}
                {...form.register(`lines.${index}.unit`)}
              />
              <PriceFields
                id={id}
                price={form.register(`lines.${index}.unitPrice`)}
                priceError={errors?.unitPrice?.message}
                taxRate={form.register(`lines.${index}.taxRate`)}
                taxRateError={errors?.taxRate?.message}
              />
            </div>
            <LineTotal totals={totals[index] ?? null} />
          </LineGroup>
        );
      })}
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => append(EMPTY_LINE)}>
        Add line
      </Button>
      <TotalsSummary totals={addTotals(totals)} />
    </div>
  );
}

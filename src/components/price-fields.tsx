import type { ComponentProps } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { FormField } from "@/components/form-field";

type Props = Readonly<{
  id: string;
  priceLabel?: string;
  price: UseFormRegisterReturn;
  priceError?: string;
  taxRate: UseFormRegisterReturn;
  taxRateError?: string;
}>;

/** A field for an amount, a quantity or a percentage. Phones show the number keys. */
export function NumberField(props: ComponentProps<typeof FormField>) {
  return <FormField inputMode="decimal" autoComplete="off" {...props} />;
}

/** The price and VAT rate of a line. */
export function PriceFields({ id, priceLabel = "Unit price (AED)", price, priceError, taxRate, taxRateError }: Props) {
  return (
    <>
      <NumberField id={`${id}-price`} label={priceLabel} error={priceError} {...price} />
      <NumberField id={`${id}-tax`} label="VAT (%)" error={taxRateError} {...taxRate} />
    </>
  );
}

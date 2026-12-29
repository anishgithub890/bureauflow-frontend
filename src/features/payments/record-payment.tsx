"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField } from "@/components/form-field";
import { NumberField } from "@/components/price-fields";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";
import { today } from "@/lib/dates";
import { amount, pastDate, requiredText } from "@/lib/form-values";
import { formatMoney, toDecimal } from "@/lib/money";
import { useSave } from "@/lib/use-save";

const paymentInput = z.object({ amount: amount(), paidOn: pastDate, reference: requiredText(200) });

type Invoice = Pick<Schema<"Invoice">, "id" | "gross_minor" | "paid_minor">;
type Props = Readonly<{ organizationId: string; invoice: Invoice }>;

const owedOf = ({ gross_minor: total, paid_minor: paid }: Invoice) => total - paid;

function PaymentForm({ organizationId, invoice, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  const form = useForm({
    resolver: zodResolver(paymentInput),
    defaultValues: { amount: toDecimal(owedOf(invoice)), paidOn: today(), reference: "" },
  });
  const { errors } = form.formState;
  const change = useSave((values: z.output<typeof paymentInput>, key) => {
    const params = { ...onceInOrganization(organizationId, key), path: { id: invoice.id } };
    const body = { amount_minor: values.amount, paid_on: values.paidOn, reference: values.reference };
    return dataOf(browserApi().POST("/invoices/{id}/payments", { params, body }));
  }, onSaved);
  return (
    <DialogForm action="Record payment" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <NumberField
        id="amount"
        label="Amount (AED)"
        help={`Still owed: ${formatMoney(owedOf(invoice))}`}
        error={errors.amount?.message}
        {...form.register("amount")}
      />
      <FormField id="paid-on" type="date" label="Paid on" error={errors.paidOn?.message} {...form.register("paidOn")} />
      <FormField
        id="reference"
        label="Bank reference"
        help="The number of the transfer or cheque."
        error={errors.reference?.message}
        {...form.register("reference")}
      />
    </DialogForm>
  );
}

export function RecordPayment(props: Props) {
  return (
    <ActionDialog
      trigger={<Button>Record payment</Button>}
      title="Record a payment"
      description="BureauFlow moves no money. Pay at your bank first, then write it down here."
    >
      {(close) => <PaymentForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

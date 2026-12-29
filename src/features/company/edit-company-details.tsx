"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField, TextAreaField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { optionalText } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";

const detailsInput = z.object({
  legalName: optionalText(200),
  address: optionalText(500),
  taxNumber: optionalText(50),
});

type Props = Readonly<{ details: Schema<"OrganizationDetails"> }>;

function DetailsForm({ details, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  // What was on screen when the dialog opened. A newer version would hide someone else's change.
  const [original] = useState(details);
  const form = useForm({
    resolver: zodResolver(detailsInput),
    defaultValues: { legalName: original.legal_name, address: original.address, taxNumber: original.tax_number },
  });
  const { errors } = form.formState;
  const change = useSave((values: z.infer<typeof detailsInput>) => {
    const { version } = original;
    const body = { version, legal_name: values.legalName, address: values.address, tax_number: values.taxNumber };
    return dataOf(browserApi().PATCH("/organization", { params: inOrganization(original.id), body }));
  }, onSaved);
  return (
    <DialogForm action="Save details" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <FormField
        id="legal-name"
        label="Legal name (optional)"
        help={`If it is empty, orders show “${original.name}”.`}
        error={errors.legalName?.message}
        {...form.register("legalName")}
      />
      <TextAreaField
        id="address"
        label="Address (optional)"
        error={errors.address?.message}
        {...form.register("address")}
      />
      <FormField
        id="tax-number"
        label="Tax number (optional)"
        help="Printed as you type it. BureauFlow does not check it."
        error={errors.taxNumber?.message}
        {...form.register("taxNumber")}
      />
    </DialogForm>
  );
}

export function EditCompanyDetails({ details }: Props) {
  return (
    <ActionDialog
      trigger={<Button>Edit</Button>}
      title="Edit company details"
      description="Orders that were already issued keep the old details."
    >
      {(close) => <DetailsForm details={details} onSaved={close} />}
    </ActionDialog>
  );
}

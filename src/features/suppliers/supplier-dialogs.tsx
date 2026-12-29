"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { Checkbox } from "@/components/checkbox-group";
import { FormField, TextAreaField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { optionalText, requiredText } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";

type Supplier = Schema<"Supplier">;

/** The same limits as the API contract, checked early for quick feedback. */
const supplierInput = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/, "Use 1 to 30 letters, numbers, hyphens and underscores."),
  name: requiredText(200),
  contactName: optionalText(200),
  email: optionalText(254).regex(/^$|^[^@\s]+@[^@\s]+$/, "Enter a valid email address."),
  phone: optionalText(50),
  address: optionalText(500),
  taxNumber: optionalText(50),
  paymentTerms: optionalText(500),
  isActive: z.boolean(),
});
type Values = z.infer<typeof supplierInput>;

const fieldsOf = (supplier?: Supplier): Values => ({
  code: supplier?.code ?? "",
  name: supplier?.name ?? "",
  contactName: supplier?.contact_name ?? "",
  email: supplier?.email ?? "",
  phone: supplier?.phone ?? "",
  address: supplier?.address ?? "",
  taxNumber: supplier?.tax_number ?? "",
  paymentTerms: supplier?.payment_terms ?? "",
  isActive: supplier?.is_active ?? true,
});

const detailsOf = (values: Values) => ({
  name: values.name,
  contact_name: values.contactName,
  email: values.email,
  phone: values.phone,
  address: values.address,
  tax_number: values.taxNumber,
  payment_terms: values.paymentTerms,
});

type FormProps = Readonly<{
  action: string;
  supplier?: Supplier;
  save: (values: Values) => Promise<unknown>;
  onSaved: () => void;
}>;

function SupplierForm({ action, supplier, save, onSaved }: FormProps) {
  const form = useForm({ resolver: zodResolver(supplierInput), defaultValues: fieldsOf(supplier) });
  const { errors } = form.formState;
  const change = useSave(save, onSaved);
  const field = (name: Exclude<keyof Values, "isActive">) => ({
    id: name,
    error: errors[name]?.message,
    ...form.register(name),
  });
  return (
    <DialogForm action={action} change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      {!supplier && <FormField label="Code" help="For example SUP-001." spellCheck={false} {...field("code")} />}
      <FormField label="Name" {...field("name")} />
      <FormField label="Contact person (optional)" {...field("contactName")} />
      <FormField label="Email (optional)" type="email" {...field("email")} />
      <FormField label="Phone (optional)" type="tel" {...field("phone")} />
      <TextAreaField label="Address (optional)" {...field("address")} />
      <FormField
        label="Tax number (optional)"
        help="Printed as you type it. BureauFlow does not check it."
        {...field("taxNumber")}
      />
      <FormField label="Payment terms (optional)" {...field("paymentTerms")} />
      {supplier && <Checkbox label="Can be used for new quotations and orders" field={form.register("isActive")} />}
    </DialogForm>
  );
}

export function AddSupplier({ organizationId }: Readonly<{ organizationId: string }>) {
  const create = (values: Values) => {
    const body = { code: values.code, ...detailsOf(values) };
    return dataOf(browserApi().POST("/suppliers", { params: inOrganization(organizationId), body }));
  };
  return (
    <ActionDialog
      trigger={<Button>Add supplier</Button>}
      title="Add a supplier"
      description="Check the code: it cannot be changed later."
    >
      {(close) => <SupplierForm action="Add supplier" save={create} onSaved={close} />}
    </ActionDialog>
  );
}

type EditProps = Readonly<{ organizationId: string; supplier: Supplier }>;

function EditForm({ organizationId, supplier, onSaved }: EditProps & Readonly<{ onSaved: () => void }>) {
  // What was on screen when the dialog opened. A newer version would hide someone else's change.
  const [original] = useState(supplier);
  const update = (values: Values) => {
    const params = { ...inOrganization(organizationId), path: { id: original.id } };
    const body = { version: original.version, ...detailsOf(values), is_active: values.isActive };
    return dataOf(browserApi().PATCH("/suppliers/{id}", { params, body }));
  };
  return <SupplierForm action="Save supplier" supplier={original} save={update} onSaved={onSaved} />;
}

export function EditSupplier(props: EditProps) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Edit</Button>}
      title={`Edit ${props.supplier.name}`}
      description="Orders that were already issued keep the old details."
    >
      {(close) => <EditForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

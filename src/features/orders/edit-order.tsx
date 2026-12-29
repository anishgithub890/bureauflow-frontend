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
import { date, optionalText } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";

const orderInput = z.object({ deliveryDate: date, deliveryAddress: optionalText(500), notes: optionalText(2000) });

type Props = Readonly<{ organizationId: string; order: Schema<"PurchaseOrder"> }>;

function OrderForm({ organizationId, order, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  // The version on screen when the dialog opened. A newer one would hide someone else's change.
  const [original] = useState(order);
  const form = useForm({
    resolver: zodResolver(orderInput),
    defaultValues: {
      deliveryDate: original.delivery_date ?? "",
      deliveryAddress: original.delivery_address,
      notes: original.notes,
    },
  });
  const { errors } = form.formState;
  const change = useSave(({ deliveryDate, deliveryAddress, notes }: z.infer<typeof orderInput>) => {
    const params = { ...inOrganization(organizationId), path: { id: original.id } };
    const body = {
      version: original.version,
      delivery_date: deliveryDate,
      delivery_address: deliveryAddress,
      notes,
    };
    return dataOf(browserApi().PATCH("/purchase-orders/{id}", { params, body }));
  }, onSaved);
  return (
    <DialogForm action="Save order" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <FormField
        id="delivery-date"
        type="date"
        label="Delivery date"
        error={errors.deliveryDate?.message}
        {...form.register("deliveryDate")}
      />
      <TextAreaField
        id="delivery-address"
        label="Delivery address (optional)"
        error={errors.deliveryAddress?.message}
        {...form.register("deliveryAddress")}
      />
      <TextAreaField
        id="notes"
        label="Notes for the supplier (optional)"
        error={errors.notes?.message}
        {...form.register("notes")}
      />
    </DialogForm>
  );
}

export function EditOrder(props: Props) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Edit</Button>}
      title="Edit order"
      description="Lines and prices come from the quotation. To change them, cancel this order and select another quotation."
    >
      {(close) => <OrderForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

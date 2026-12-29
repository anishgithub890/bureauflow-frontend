"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { FormField, TextAreaField } from "@/components/form-field";
import { LineGroup } from "@/components/line-group";
import { PageSection } from "@/components/page";
import { FieldGrid, PageForm } from "@/components/page-form";
import { NumberField } from "@/components/price-fields";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { formatQuantity } from "@/lib/quantity";
import { useSave } from "@/lib/use-save";
import { bodyOf, deliveryInput, fieldsOf, openLines, type DeliveryFields, type DeliveryValues } from "./delivery-input";

type LineProps = Readonly<{
  form: UseFormReturn<DeliveryFields, unknown, DeliveryValues>;
  index: number;
  line: Schema<"PurchaseOrderLine">;
}>;

function DeliveryLine({ form, index, line }: LineProps) {
  const { rejected, expected } = useWatch({ control: form.control, name: `lines.${index}` });
  const errors = form.formState.errors.lines?.[index];
  const isRefused = rejected.trim() !== "" && Number(rejected) !== 0;
  return (
    <LineGroup legend={line.description}>
      <p className="text-sm text-muted-foreground">
        Still expected: {formatQuantity(expected)} {line.unit}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]">
        <NumberField
          id={`line-${index}-accepted`}
          label={`Accepted (${line.unit})`}
          error={errors?.accepted?.message}
          {...form.register(`lines.${index}.accepted`)}
        />
        <NumberField
          id={`line-${index}-rejected`}
          label={`Refused (${line.unit})`}
          error={errors?.rejected?.message}
          {...form.register(`lines.${index}.rejected`)}
        />
        {isRefused && (
          <FormField
            id={`line-${index}-reason`}
            label="Why was it refused?"
            placeholder="Broken, wrong item, too many"
            error={errors?.rejectionReason?.message}
            {...form.register(`lines.${index}.rejectionReason`)}
          />
        )}
      </div>
    </LineGroup>
  );
}

type Props = Readonly<{
  organizationId: string;
  orderPath: string;
  order: Schema<"PurchaseOrder">;
  /** Suggested day of the delivery */
  day: string;
  /** The draft to edit; leave it out for a new one */
  receipt?: Schema<"Receipt">;
}>;

/** Records what arrived. Nothing counts until the delivery is confirmed on the next page. */
export function DeliveryForm({ organizationId, orderPath, order, day, receipt }: Props) {
  const router = useRouter();
  // What was on screen when the form opened. A newer version would hide someone else's change.
  const [original] = useState(receipt);
  const [lines] = useState(() => openLines(order.lines, receipt));
  const form = useForm({ resolver: zodResolver(deliveryInput), defaultValues: fieldsOf(lines, day, original) });
  const { errors } = form.formState;
  const change = useSave(
    (values: DeliveryValues) => {
      const header = inOrganization(organizationId);
      if (!original) {
        const params = { ...header, path: { id: order.id } };
        return dataOf(browserApi().POST("/purchase-orders/{id}/receipts", { params, body: bodyOf(values) }));
      }
      const params = { ...header, path: { id: original.id } };
      const body = { version: original.version, ...bodyOf(values) };
      return dataOf(browserApi().PATCH("/receipts/{id}", { params, body }));
    },
    ({ id }) => router.push(`${orderPath}/deliveries/${id}`),
  );
  const nothingEntered = errors.lines?.message ?? errors.lines?.root?.message;
  return (
    <PageForm
      action="Save and check"
      change={change}
      cancelHref={original ? `${orderPath}/deliveries/${original.id}` : orderPath}
      onSubmit={form.handleSubmit((values) => change.mutate(values))}
    >
      <FieldGrid>
        <FormField
          id="received-on"
          type="date"
          label="Received on"
          error={errors.receivedOn?.message}
          {...form.register("receivedOn")}
        />
        <FormField
          id="delivery-note"
          label="Delivery note number (optional)"
          error={errors.deliveryNote?.message}
          {...form.register("deliveryNote")}
        />
        <TextAreaField
          id="remarks"
          label="Remarks (optional)"
          error={errors.remarks?.message}
          {...form.register("remarks")}
        />
      </FieldGrid>
      <PageSection
        title="What arrived"
        intro="Change the numbers if something is missing. Leave a field empty for nothing."
      >
        <div className="grid gap-4">
          {lines.map((line, index) => (
            <DeliveryLine key={line.id} form={form} index={index} line={line} />
          ))}
          {nothingEntered && (
            <p role="alert" className="text-sm text-destructive">
              {nothingEntered}
            </p>
          )}
        </div>
      </PageSection>
    </PageForm>
  );
}

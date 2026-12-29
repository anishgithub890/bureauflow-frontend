"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormField, SelectField, TextAreaField } from "@/components/form-field";
import { PageSection } from "@/components/page";
import { FieldGrid, PageForm } from "@/components/page-form";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { bodyOf, fieldsOf, quotationInput, type QuotationValues } from "./quotation-input";
import { QuotationLines } from "./quotation-lines";

type Props = Readonly<{
  organizationId: string;
  requisitionId: string;
  /** Address of the requisition's quotations */
  path: string;
  requestedLines: readonly Schema<"RequisitionLine">[];
  suppliers: readonly Readonly<{ value: string; label: string }>[];
  /** The draft to edit; leave it out for a new one */
  quotation?: Schema<"Quotation">;
}>;

type Place = Readonly<{ organizationId: string; requisitionId: string; original?: Schema<"Quotation"> }>;

function save({ organizationId, requisitionId, original }: Place, values: QuotationValues) {
  const { validUntil, deliveryDate } = values;
  if (!original) {
    const params = { ...inOrganization(organizationId), path: { id: requisitionId } };
    const body = { ...bodyOf(values), valid_until: validUntil, delivery_date: deliveryDate };
    return dataOf(browserApi().POST("/requisitions/{id}/quotations", { params, body }));
  }
  const params = { ...inOrganization(organizationId), path: { id: original.id } };
  const dates = { valid_until: validUntil ?? null, delivery_date: deliveryDate ?? null };
  const body = { version: original.version, ...bodyOf(values), ...dates };
  return dataOf(browserApi().PATCH("/quotations/{id}", { params, body }));
}

/** Copies a supplier's offer into the system. */
export function QuotationForm({ organizationId, requisitionId, path, requestedLines, suppliers, quotation }: Props) {
  const router = useRouter();
  // The version on screen when the form opened. A newer one would hide someone else's change.
  const [original] = useState(quotation);
  const form = useForm({ resolver: zodResolver(quotationInput), defaultValues: fieldsOf(requestedLines, original) });
  const { errors } = form.formState;
  const change = useSave(
    (values: QuotationValues) => save({ organizationId, requisitionId, original }, values),
    ({ id }) => router.push(`${path}/${id}`),
  );
  return (
    <PageForm
      action="Save draft"
      change={change}
      cancelHref={original ? `${path}/${original.id}` : path.replace(/\/quotations$/, "")}
      onSubmit={form.handleSubmit((values) => change.mutate(values))}
    >
      <FieldGrid>
        <SelectField
          id="supplier"
          label="Supplier"
          placeholder="Choose a supplier"
          options={suppliers}
          error={errors.supplierId?.message}
          {...form.register("supplierId")}
        />
        <FormField
          id="reference"
          label="Supplier's number (optional)"
          error={errors.reference?.message}
          {...form.register("reference")}
        />
        <FormField
          id="valid-until"
          type="date"
          label="Valid until (optional)"
          help="After this day it cannot be selected."
          error={errors.validUntil?.message}
          {...form.register("validUntil")}
        />
        <FormField
          id="delivery-date"
          type="date"
          label="Delivery date (optional)"
          error={errors.deliveryDate?.message}
          {...form.register("deliveryDate")}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            id="terms"
            label="Terms (optional)"
            error={errors.terms?.message}
            {...form.register("terms")}
          />
        </div>
      </FieldGrid>
      <PageSection title="Prices" intro="Leave a price empty if the supplier has not given it yet.">
        <QuotationLines form={form} requestedLines={requestedLines} />
      </PageSection>
    </PageForm>
  );
}

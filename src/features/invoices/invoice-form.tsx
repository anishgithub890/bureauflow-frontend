"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { LineGroup } from "@/components/line-group";
import { PageSection } from "@/components/page";
import { FieldGrid, PageForm } from "@/components/page-form";
import { NumberField, PriceFields } from "@/components/price-fields";
import { addTotals, LineTotal, typedTotals } from "@/components/totals";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization, onceInOrganization } from "@/lib/browser-api";
import { formatMoney, parseMoney, type Totals } from "@/lib/money";
import { useSave } from "@/lib/use-save";
import { bodyOf, fieldsOf, invoiceInput, type InvoiceFields, type InvoiceValues } from "./invoice-input";

type Form = UseFormReturn<InvoiceFields, unknown, InvoiceValues>;

function InvoiceLines({ form, order }: Readonly<{ form: Form; order: Schema<"PurchaseOrder"> }>) {
  const typed = useWatch({ control: form.control, name: "lines" });
  const { errors } = form.formState;
  const nothingEntered = errors.lines?.message ?? errors.lines?.root?.message;
  return (
    <div className="grid gap-4">
      {order.lines.map((line, index) => (
        <LineGroup key={line.id} legend={line.description}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField
              id={`line-${index}-quantity`}
              label="Quantity"
              error={errors.lines?.[index]?.quantity?.message}
              {...form.register(`lines.${index}.quantity`)}
            />
            <FormField
              id={`line-${index}-unit`}
              label="Unit"
              error={errors.lines?.[index]?.unit?.message}
              {...form.register(`lines.${index}.unit`)}
            />
            <PriceFields
              id={`line-${index}`}
              price={form.register(`lines.${index}.unitPrice`)}
              priceError={errors.lines?.[index]?.unitPrice?.message}
              taxRate={form.register(`lines.${index}.taxRate`)}
              taxRateError={errors.lines?.[index]?.taxRate?.message}
            />
          </div>
          <LineTotal totals={typed[index] ? typedTotals(typed[index]) : null} />
        </LineGroup>
      ))}
      {nothingEntered && (
        <p role="alert" className="text-sm text-destructive">
          {nothingEntered}
        </p>
      )}
    </div>
  );
}

/** Warns early if the printed total is not the sum of the lines. It never blocks: the paper may be wrong. */
function DifferenceNotice({ form }: Readonly<{ form: Form }>) {
  const { lines, gross } = useWatch({ control: form.control }) as InvoiceFields;
  const calculated: Totals = addTotals(lines.map(typedTotals));
  const stated = parseMoney(gross);
  if (stated === null || stated === calculated.gross) return null;
  return (
    <p role="status" className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm">
      The lines add up to {formatMoney(calculated.gross)}, but you typed {formatMoney(stated)}. Check both. If the
      invoice really says this, save it anyway.
    </p>
  );
}

type Props = Readonly<{
  organizationId: string;
  /** Address of the invoices */
  path: string;
  order: Schema<"PurchaseOrder">;
  /** The invoice to correct; leave it out for a new one */
  invoice?: Schema<"Invoice">;
}>;

function save(
  organizationId: string,
  orderId: string,
  key: string,
  values: InvoiceValues,
  original?: Schema<"Invoice">,
) {
  if (!original) {
    const body = { purchase_order_id: orderId, ...bodyOf(values), due_date: values.dueDate };
    return dataOf(browserApi().POST("/invoices", { params: onceInOrganization(organizationId, key), body }));
  }
  const params = { ...inOrganization(organizationId), path: { id: original.id } };
  const body = { version: original.version, ...bodyOf(values), due_date: values.dueDate ?? null };
  return dataOf(browserApi().PATCH("/invoices/{id}", { params, body }));
}

/** Copies a supplier's invoice into the system and checks it at once. */
export function InvoiceForm({ organizationId, path, order, invoice }: Props) {
  const router = useRouter();
  // What was on screen when the form opened. A newer version would hide someone else's change.
  const [original] = useState(invoice);
  const [fields] = useState(() => fieldsOf(order, invoice));
  const form = useForm({ resolver: zodResolver(invoiceInput), defaultValues: fields });
  const { errors } = form.formState;
  const change = useSave(
    async (values: InvoiceValues, key) => {
      const saved = await save(organizationId, order.id, key, values, original);
      const params = { ...inOrganization(organizationId), path: { id: saved.id } };
      // The invoice is saved. If only the check fails, its page says "Not checked" and offers the check again.
      await browserApi()
        .POST("/invoices/{id}/match", { params })
        .catch(() => undefined);
      return saved;
    },
    ({ id }) => router.push(`${path}/${id}`),
  );
  return (
    <PageForm
      action="Save and check"
      change={change}
      cancelHref={original ? `${path}/${original.id}` : path}
      onSubmit={form.handleSubmit((values) => change.mutate(values))}
    >
      <FieldGrid>
        <FormField
          id="supplier-number"
          label="Supplier's invoice number"
          error={errors.supplierNumber?.message}
          {...form.register("supplierNumber")}
        />
        <FormField
          id="invoice-date"
          type="date"
          label="Invoice date"
          error={errors.invoiceDate?.message}
          {...form.register("invoiceDate")}
        />
        <FormField
          id="due-date"
          type="date"
          label="Due date (optional)"
          error={errors.dueDate?.message}
          {...form.register("dueDate")}
        />
      </FieldGrid>
      <PageSection
        title="Items on the invoice"
        intro="Filled in with what was delivered and not invoiced yet. Change it to what the invoice says. Leave the quantity empty if an item is not on it."
      >
        <InvoiceLines form={form} order={order} />
      </PageSection>
      <PageSection title="Totals on the invoice" intro="Type them exactly as printed.">
        <div className="grid gap-4">
          <FieldGrid>
            <NumberField id="net" label="Net (AED)" error={errors.net?.message} {...form.register("net")} />
            <NumberField id="tax" label="VAT (AED)" error={errors.tax?.message} {...form.register("tax")} />
            <NumberField id="gross" label="Total (AED)" error={errors.gross?.message} {...form.register("gross")} />
          </FieldGrid>
          <DifferenceNotice form={form} />
        </div>
      </PageSection>
    </PageForm>
  );
}

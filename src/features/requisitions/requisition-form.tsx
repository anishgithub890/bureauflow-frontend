"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormField, SelectField, TextAreaField } from "@/components/form-field";
import { PageSection } from "@/components/page";
import { FieldGrid, PageForm } from "@/components/page-form";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { bodyOf, fieldsOf, requisitionInput, type RequisitionValues } from "./requisition-input";
import { RequisitionLines } from "./requisition-lines";

type Option = Readonly<{ value: string; label: string }>;
type Props = Readonly<{
  organizationId: string;
  /** Address of the requisition list */
  path: string;
  projects: readonly Option[];
  categories: readonly Option[];
  /** The draft to edit; leave it out for a new one */
  requisition?: Schema<"Requisition">;
}>;

/** The sites of the chosen project that can still be used, and the one already chosen. */
function useSites(organizationId: string, projectId: string, chosenSiteId?: string) {
  return useQuery({
    queryKey: ["sites", organizationId, projectId],
    enabled: Boolean(projectId),
    queryFn: () => {
      const params = { ...inOrganization(organizationId), query: { project_id: projectId } };
      return dataOf(browserApi().GET("/sites", { params }));
    },
    select: (sites) =>
      sites
        .filter(({ id, is_active }) => is_active || id === chosenSiteId)
        .map(({ id, name }) => ({ value: id, label: name })),
  });
}

function save(organizationId: string, original: Schema<"Requisition"> | undefined, values: RequisitionValues) {
  const params = inOrganization(organizationId);
  const siteId = values.siteId || undefined;
  if (!original) {
    return dataOf(browserApi().POST("/requisitions", { params, body: { ...bodyOf(values), site_id: siteId } }));
  }
  const body = { version: original.version, ...bodyOf(values), site_id: siteId ?? null };
  return dataOf(browserApi().PATCH("/requisitions/{id}", { params: { ...params, path: { id: original.id } }, body }));
}

export function RequisitionForm({ organizationId, path, projects, categories, requisition }: Props) {
  const router = useRouter();
  // The version on screen when the form opened. A newer one would hide another change.
  const [original] = useState(requisition);
  const form = useForm({ resolver: zodResolver(requisitionInput), defaultValues: fieldsOf(original) });
  const { errors } = form.formState;
  const projectId = useWatch({ control: form.control, name: "projectId" });
  const sites = useSites(organizationId, projectId, original?.site_id);
  const change = useSave(
    (values: RequisitionValues) => save(organizationId, original, values),
    ({ id }) => router.push(`${path}/${id}`),
  );
  return (
    <PageForm
      action="Save draft"
      change={change}
      cancelHref={original ? `${path}/${original.id}` : path}
      onSubmit={form.handleSubmit((values) => change.mutate(values))}
    >
      <FieldGrid>
        <SelectField
          id="project"
          label="Project"
          placeholder="Choose a project"
          options={projects}
          error={errors.projectId?.message}
          {...form.register("projectId", { onChange: () => form.setValue("siteId", "") })}
        />
        <SelectField
          key={`${projectId}-${sites.isSuccess}`} // starts again when the choices arrive
          id="site"
          label="Site (optional)"
          placeholder={sites.isFetching ? "Loading…" : "No site"}
          options={sites.data ?? []}
          help={sites.isError ? "The sites could not be loaded. You can add the site later." : undefined}
          {...form.register("siteId")}
        />
        <SelectField
          id="category"
          label="Cost category"
          placeholder="Choose a category"
          options={categories}
          error={errors.categoryId?.message}
          {...form.register("categoryId")}
        />
        <FormField
          id="required-date"
          type="date"
          label="Needed by"
          error={errors.requiredDate?.message}
          {...form.register("requiredDate")}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            id="justification"
            label="Why is it needed?"
            help="The people who approve it read this first."
            error={errors.justification?.message}
            {...form.register("justification")}
          />
        </div>
      </FieldGrid>
      <PageSection title="What to buy" intro="Estimate the prices. Suppliers give their own prices later.">
        <RequisitionLines form={form} />
      </PageSection>
    </PageForm>
  );
}

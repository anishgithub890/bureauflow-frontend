"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { Checkbox } from "@/components/checkbox-group";
import { FormField } from "@/components/form-field";
import { RowButton } from "@/components/row-button";
import { Button } from "@/components/ui/button";
import type { components } from "@/generated/api";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { siteInput } from "./project-input";

type Site = components["schemas"]["Site"];
type Values = z.infer<typeof siteInput>;
type FormProps = Readonly<{
  action: string;
  site?: Site;
  save: (values: Values) => Promise<unknown>;
  onSaved: () => void;
}>;

function SiteForm({ action, site, save, onSaved }: FormProps) {
  const form = useForm({
    resolver: zodResolver(siteInput),
    defaultValues: { name: site?.name ?? "", address: site?.address ?? "", isActive: site?.is_active ?? true },
  });
  const { errors } = form.formState;
  const change = useSave(save, onSaved);
  return (
    <DialogForm action={action} change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <FormField id="name" label="Name" error={errors.name?.message} {...form.register("name")} />
      <FormField
        id="address"
        label="Address (optional)"
        error={errors.address?.message}
        {...form.register("address")}
      />
      {site && <Checkbox label="Can be used in new requests" field={form.register("isActive")} />}
    </DialogForm>
  );
}

export function AddSite({ organizationId, projectId }: Readonly<{ organizationId: string; projectId: string }>) {
  const create = ({ name, address }: Values) => {
    const body = { project_id: projectId, name, address };
    return dataOf(browserApi().POST("/sites", { params: inOrganization(organizationId), body }));
  };
  return (
    <ActionDialog
      trigger={<Button variant="outline">Add site</Button>}
      title="Add a site"
      description="A place where work happens and goods are delivered."
    >
      {(close) => <SiteForm action="Add site" save={create} onSaved={close} />}
    </ActionDialog>
  );
}

export function EditSite({ organizationId, site }: Readonly<{ organizationId: string; site: Site }>) {
  const update = ({ name, address, isActive }: Values) => {
    const params = { ...inOrganization(organizationId), path: { id: site.id } };
    return dataOf(browserApi().PATCH("/sites/{id}", { params, body: { name, address, is_active: isActive } }));
  };
  return (
    <ActionDialog
      trigger={<RowButton action="Edit" subject={site.name} />}
      title={`Edit ${site.name}`}
      description="Switching a site off affects only new requests."
    >
      {(close) => <SiteForm action="Save site" site={site} save={update} onSaved={close} />}
    </ActionDialog>
  );
}

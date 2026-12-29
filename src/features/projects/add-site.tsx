"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { siteInput } from "./project-input";

type Props = Readonly<{ organizationId: string; projectId: string }>;

function SiteForm({ organizationId, projectId, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  const form = useForm({ resolver: zodResolver(siteInput), defaultValues: { name: "", address: "" } });
  const { errors } = form.formState;
  const creation = useSave((values: z.infer<typeof siteInput>) => {
    const body = { project_id: projectId, ...values };
    return dataOf(browserApi().POST("/sites", { params: inOrganization(organizationId), body }));
  }, onSaved);
  return (
    <DialogForm action="Add site" change={creation} onSubmit={form.handleSubmit((values) => creation.mutate(values))}>
      <FormField id="name" label="Name" error={errors.name?.message} {...form.register("name")} />
      <FormField
        id="address"
        label="Address (optional)"
        error={errors.address?.message}
        {...form.register("address")}
      />
    </DialogForm>
  );
}

export function AddSite(props: Props) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Add site</Button>}
      title="Add a site"
      description="A place where work happens and goods are delivered. It cannot be changed later."
    >
      {(close) => <SiteForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

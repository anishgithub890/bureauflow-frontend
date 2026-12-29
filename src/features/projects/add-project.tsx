"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { projectInput } from "./project-input";

type FormProps = Readonly<{ organizationId: string; onSaved: () => void }>;

function ProjectForm({ organizationId, onSaved }: FormProps) {
  const form = useForm({ resolver: zodResolver(projectInput), defaultValues: { code: "", name: "" } });
  const { errors } = form.formState;
  const creation = useSave(
    (body: z.infer<typeof projectInput>) =>
      dataOf(browserApi().POST("/projects", { params: inOrganization(organizationId), body })),
    onSaved,
  );
  return (
    <DialogForm
      action="Add project"
      change={creation}
      onSubmit={form.handleSubmit((values) => creation.mutate(values))}
    >
      <FormField
        id="code"
        label="Code"
        help="A short code people recognize, such as TOWER-1."
        autoCapitalize="characters"
        spellCheck={false}
        error={errors.code?.message}
        {...form.register("code")}
      />
      <FormField id="name" label="Name" error={errors.name?.message} {...form.register("name")} />
    </DialogForm>
  );
}

export function AddProject({ organizationId }: Readonly<{ organizationId: string }>) {
  return (
    <ActionDialog
      trigger={<Button>Add project</Button>}
      title="Add a project"
      description="Check the code and name: they cannot be changed later."
    >
      {(close) => <ProjectForm organizationId={organizationId} onSaved={close} />}
    </ActionDialog>
  );
}

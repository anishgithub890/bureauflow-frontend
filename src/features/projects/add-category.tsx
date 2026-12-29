"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { categoryInput } from "./project-input";

type FormProps = Readonly<{ organizationId: string; onSaved: () => void }>;

function CategoryForm({ organizationId, onSaved }: FormProps) {
  const form = useForm({ resolver: zodResolver(categoryInput), defaultValues: { name: "" } });
  const creation = useSave(
    (body: z.infer<typeof categoryInput>) =>
      dataOf(browserApi().POST("/cost-categories", { params: inOrganization(organizationId), body })),
    onSaved,
  );
  return (
    <DialogForm
      action="Add category"
      change={creation}
      onSubmit={form.handleSubmit((values) => creation.mutate(values))}
    >
      <FormField id="name" label="Name" error={form.formState.errors.name?.message} {...form.register("name")} />
    </DialogForm>
  );
}

export function AddCategory({ organizationId }: Readonly<{ organizationId: string }>) {
  return (
    <ActionDialog
      trigger={<Button>Add category</Button>}
      title="Add a cost category"
      description="A kind of spending with its own budget, such as Steel. It cannot be changed later."
    >
      {(close) => <CategoryForm organizationId={organizationId} onSaved={close} />}
    </ActionDialog>
  );
}

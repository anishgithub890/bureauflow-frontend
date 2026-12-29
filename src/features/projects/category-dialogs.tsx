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
import { categoryInput } from "./project-input";

type Category = components["schemas"]["CostCategory"];
type Values = z.infer<typeof categoryInput>;
type FormProps = Readonly<{
  action: string;
  category?: Category;
  save: (values: Values) => Promise<unknown>;
  onSaved: () => void;
}>;

function CategoryForm({ action, category, save, onSaved }: FormProps) {
  const form = useForm({
    resolver: zodResolver(categoryInput),
    defaultValues: { name: category?.name ?? "", isActive: category?.is_active ?? true },
  });
  const change = useSave(save, onSaved);
  return (
    <DialogForm action={action} change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <FormField id="name" label="Name" error={form.formState.errors.name?.message} {...form.register("name")} />
      {category && <Checkbox label="Can be used in new requests" field={form.register("isActive")} />}
    </DialogForm>
  );
}

export function AddCategory({ organizationId }: Readonly<{ organizationId: string }>) {
  const create = ({ name }: Values) =>
    dataOf(browserApi().POST("/cost-categories", { params: inOrganization(organizationId), body: { name } }));
  return (
    <ActionDialog
      trigger={<Button>Add category</Button>}
      title="Add a cost category"
      description="A kind of spending with its own budget, such as Steel."
    >
      {(close) => <CategoryForm action="Add category" save={create} onSaved={close} />}
    </ActionDialog>
  );
}

export function EditCategory({ organizationId, category }: Readonly<{ organizationId: string; category: Category }>) {
  const update = ({ name, isActive }: Values) => {
    const params = { ...inOrganization(organizationId), path: { id: category.id } };
    return dataOf(browserApi().PATCH("/cost-categories/{id}", { params, body: { name, is_active: isActive } }));
  };
  return (
    <ActionDialog
      trigger={<RowButton action="Edit" subject={category.name} />}
      title={`Edit ${category.name}`}
      description="Switching a category off affects only new budgets and requests."
    >
      {(close) => <CategoryForm action="Save category" category={category} save={update} onSaved={close} />}
    </ActionDialog>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ActionDialog, ConfirmForm, DialogForm } from "@/components/action-dialog";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import type { components } from "@/generated/api";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { nameInput, projectInput } from "./project-input";

type Project = components["schemas"]["Project"];
type ProjectPatch = components["schemas"]["ProjectPatch"];
type NewProps = Readonly<{ organizationId: string }>;
type EditProps = Readonly<{ organizationId: string; project: Project }>;
type OnSaved = Readonly<{ onSaved: () => void }>;

const patchProject = (organizationId: string, id: string, body: ProjectPatch) =>
  dataOf(browserApi().PATCH("/projects/{id}", { params: { ...inOrganization(organizationId), path: { id } }, body }));

function NewProjectForm({ organizationId, onSaved }: NewProps & OnSaved) {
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

export function AddProject({ organizationId }: NewProps) {
  return (
    <ActionDialog
      trigger={<Button>Add project</Button>}
      title="Add a project"
      description="Check the code: it cannot be changed later."
    >
      {(close) => <NewProjectForm organizationId={organizationId} onSaved={close} />}
    </ActionDialog>
  );
}

function RenameForm({ organizationId, project, onSaved }: EditProps & OnSaved) {
  // The version on screen when the dialog opened. A newer one would hide someone else's change.
  const [{ id, version }] = useState(project);
  const form = useForm({ resolver: zodResolver(nameInput), defaultValues: { name: project.name } });
  const change = useSave(
    ({ name }: z.infer<typeof nameInput>) => patchProject(organizationId, id, { version, name }),
    onSaved,
  );
  return (
    <DialogForm action="Save name" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <FormField id="name" label="Name" error={form.formState.errors.name?.message} {...form.register("name")} />
    </DialogForm>
  );
}

export function RenameProject(props: EditProps) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Rename</Button>}
      title="Rename project"
      description={`The code ${props.project.code} stays the same.`}
    >
      {(close) => <RenameForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

/** Archives an active project, or makes an archived one active again. */
export function ArchiveProject({ organizationId, project: { id, name, status, version } }: EditProps) {
  const isActive = status === "ACTIVE";
  const action = isActive ? "Archive" : "Reactivate";
  const change = () => patchProject(organizationId, id, { version, status: isActive ? "ARCHIVED" : "ACTIVE" });
  return (
    <ActionDialog
      trigger={<Button variant="outline">{action}</Button>}
      title={`${action} ${name}?`}
      description={
        isActive
          ? "Nobody can request purchases for it any more. Approvals already running continue. You can reactivate it later."
          : "People can request purchases for it again."
      }
    >
      {(close) => <ConfirmForm action={`${action} project`} confirm={change} onSaved={close} />}
    </ActionDialog>
  );
}

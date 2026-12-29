"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { CheckboxGroup } from "@/components/checkbox-group";
import { Button } from "@/components/ui/button";
import type { components } from "@/generated/api";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";

type Project = components["schemas"]["Project"];
type Person = Readonly<{ id: string; name: string; email: string }>;
type Props = Readonly<{ organizationId: string; project: Project; people: readonly Person[] }>;

function PeopleForm({ organizationId, project, people, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  // The version on screen when the dialog opened. A newer one would hide someone else's change.
  const [{ id, version, members = [] }] = useState(project);
  const form = useForm({ defaultValues: { memberIds: members.map((member) => member.id) } });
  const change = useSave((memberIds: string[]) => {
    const params = { ...inOrganization(organizationId), path: { id } };
    return dataOf(browserApi().PUT("/projects/{id}/members", { params, body: { version, member_ids: memberIds } }));
  }, onSaved);
  return (
    <DialogForm
      action="Save people"
      change={change}
      onSubmit={form.handleSubmit(({ memberIds }) => change.mutate(memberIds))}
    >
      <CheckboxGroup
        legend="People on this project"
        options={people.map((person) => ({ value: person.id, label: person.name, help: person.email }))}
        field={form.register("memberIds")}
      />
    </DialogForm>
  );
}

/** Chooses who works on a project, starting from the people assigned now. */
export function AssignPeople(props: Props) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Assign people</Button>}
      title="Assign people"
      description="Tick everyone who works on this project. People you untick lose access to it."
    >
      {(close) => <PeopleForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

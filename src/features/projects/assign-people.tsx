"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { Checkbox, CheckboxGroup } from "@/components/checkbox-group";
import { Button } from "@/components/ui/button";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";

type Person = Readonly<{ id: string; name: string; email: string }>;
type Props = Readonly<{ organizationId: string; projectId: string; people: readonly Person[] }>;

const input = z
  .object({ memberIds: z.array(z.string()), isEmptied: z.boolean() })
  .refine(({ memberIds, isEmptied }) => isEmptied || memberIds.length > 0, {
    path: ["memberIds"],
    message: "Choose at least one person, or choose to remove everyone.",
  });

type FormProps = Props & Readonly<{ onSaved: (memberIds: readonly string[]) => void }>;

function PeopleForm({ organizationId, projectId, people, onSaved }: FormProps) {
  const form = useForm({
    resolver: zodResolver(input),
    defaultValues: { memberIds: [] as string[], isEmptied: false },
  });
  const change = useSave(async ({ memberIds, isEmptied }: z.infer<typeof input>) => {
    const chosen = isEmptied ? [] : memberIds;
    const params = { ...inOrganization(organizationId), path: { id: projectId } };
    await dataOf(browserApi().PUT("/projects/{id}/members", { params, body: { member_ids: chosen } }));
    return chosen;
  }, onSaved);
  return (
    <DialogForm action="Replace people" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <CheckboxGroup
        legend="People on this project"
        options={people.map(({ id, name, email }) => ({ value: id, label: name, help: email }))}
        field={form.register("memberIds")}
        error={form.formState.errors.memberIds?.message}
      />
      <Checkbox label="Remove everyone from this project" field={form.register("isEmptied")} />
    </DialogForm>
  );
}

/** Sets who works on a project. The API cannot tell who is assigned now, so the dialog warns about that. */
export function AssignPeople(props: Props) {
  const [assigned, setAssigned] = useState<readonly string[]>();
  const names = props.people.filter(({ id }) => assigned?.includes(id)).map(({ name }) => name);
  return (
    <div className="grid justify-items-start gap-3">
      <ActionDialog
        trigger={<Button variant="outline">Assign people</Button>}
        title="Assign people"
        description="Your choice replaces everyone assigned now. BureauFlow cannot show the current people yet, so choose everybody who should be on this project."
      >
        {(close) => (
          <PeopleForm
            {...props}
            onSaved={(memberIds) => {
              setAssigned(memberIds);
              close();
            }}
          />
        )}
      </ActionDialog>
      {assigned && (
        <p role="status" className="text-sm">
          {names.length > 0 ? `Assigned: ${names.join(", ")}.` : "Nobody is assigned now."}
        </p>
      )}
    </div>
  );
}

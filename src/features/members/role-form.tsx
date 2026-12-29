"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DialogForm } from "@/components/action-dialog";
import { CheckboxGroup } from "@/components/checkbox-group";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { ROLE_OPTIONS, roleSelection, type RoleKey } from "@/lib/roles";
import { useSave } from "@/lib/use-save";

const input = z.object({ roles: roleSelection });
type Props = Readonly<{ organizationId: string; memberId: string; roles: RoleKey[]; onSaved: () => void }>;

export function RoleForm({ organizationId, memberId, roles, onSaved }: Props) {
  const form = useForm({ resolver: zodResolver(input), defaultValues: { roles } });
  const change = useSave((body: z.infer<typeof input>) => {
    const params = { ...inOrganization(organizationId), path: { id: memberId } };
    return dataOf(browserApi().PUT("/members/{id}/roles", { params, body }));
  }, onSaved);
  return (
    <DialogForm action="Save roles" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <CheckboxGroup
        legend="Roles"
        options={ROLE_OPTIONS}
        field={form.register("roles")}
        error={form.formState.errors.roles?.message}
      />
    </DialogForm>
  );
}

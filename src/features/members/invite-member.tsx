"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { CheckboxGroup } from "@/components/checkbox-group";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { ROLE_OPTIONS, roleSelection } from "@/lib/roles";
import { useSave } from "@/lib/use-save";

const input = z.object({
  email: z.string().trim().pipe(z.email("Enter a complete email address.")),
  roles: roleSelection,
});
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

type FormProps = Readonly<{ organizationId: string; onDone: () => void }>;

function InvitationForm({ organizationId, onDone }: FormProps) {
  const form = useForm({ resolver: zodResolver(input), defaultValues: { email: "", roles: [] } });
  const { errors } = form.formState;
  const invitation = useSave((body: z.infer<typeof input>) =>
    dataOf(browserApi().POST("/invitations", { params: inOrganization(organizationId), body })),
  );

  if (invitation.data) {
    const { email, expires_at: expiresAt } = invitation.data;
    return (
      <div className="grid gap-6">
        <p role="status">
          We sent an invitation to {email}. The link works until {day.format(new Date(expiresAt))}. They appear in the
          list after they accept.
        </p>
        <Button className="justify-self-end" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }
  return (
    <DialogForm
      action="Send invitation"
      change={invitation}
      onSubmit={form.handleSubmit((values) => invitation.mutate(values))}
    >
      <FormField id="email" type="email" label="Email" error={errors.email?.message} {...form.register("email")} />
      <CheckboxGroup
        legend="Roles"
        options={ROLE_OPTIONS}
        field={form.register("roles")}
        error={errors.roles?.message}
      />
    </DialogForm>
  );
}

export function InviteMember({ organizationId }: Readonly<{ organizationId: string }>) {
  return (
    <ActionDialog
      trigger={<Button>Invite person</Button>}
      title="Invite a person"
      description="They get an email with a link. A new invitation replaces an earlier one to the same address."
    >
      {(close) => <InvitationForm organizationId={organizationId} onDone={close} />}
    </ActionDialog>
  );
}

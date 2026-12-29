"use client";

import { DialogForm } from "@/components/action-dialog";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";

type Props = Readonly<{ organizationId: string; memberId: string; onSaved: () => void }>;

export function RemoveForm({ organizationId, memberId, onSaved }: Props) {
  const removal = useSave(() => {
    const params = { ...inOrganization(organizationId), path: { id: memberId } };
    return dataOf(browserApi().POST("/members/{id}/revoke", { params }));
  }, onSaved);
  return (
    <DialogForm
      action="Remove access"
      isDestructive
      change={removal}
      onSubmit={(event) => {
        event.preventDefault();
        removal.mutate(undefined);
      }}
    />
  );
}

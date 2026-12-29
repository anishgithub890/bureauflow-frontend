"use client";

import { useState } from "react";
import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";

type Requisition = Pick<Schema<"Requisition">, "id" | "version">;
type SubmitProps = Readonly<{ organizationId: string; requisition: Requisition }>;

function SubmitForm({ organizationId, requisition, onSaved }: SubmitProps & Readonly<{ onSaved: () => void }>) {
  const [{ id, version }] = useState(requisition); // what the user saw when the dialog opened
  const submit = (key: string) => {
    const params = { ...onceInOrganization(organizationId, key), path: { id } };
    return dataOf(browserApi().POST("/requisitions/{id}/submit", { params, body: { version } }));
  };
  return <ConfirmForm action="Submit for approval" confirm={submit} onSaved={onSaved} />;
}

export function SubmitRequisition(props: SubmitProps) {
  return (
    <ActionDialog
      trigger={<Button>Submit for approval</Button>}
      title="Submit this request?"
      description="The total is reserved in the budget, and the approvers are told. You cannot edit it afterwards."
    >
      {(close) => <SubmitForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

export function CancelRequisition({ organizationId, id }: Readonly<{ organizationId: string; id: string }>) {
  return (
    <ReasonDialog
      trigger={<Button variant="outline">Cancel request</Button>}
      title="Cancel this request?"
      description="Any money reserved for it becomes available again. This cannot be undone."
      action="Cancel request"
      isDestructive
      save={(reason, key) => {
        const params = { ...onceInOrganization(organizationId, key), path: { id } };
        return dataOf(browserApi().POST("/requisitions/{id}/cancel", { params, body: { reason } }));
      }}
    />
  );
}

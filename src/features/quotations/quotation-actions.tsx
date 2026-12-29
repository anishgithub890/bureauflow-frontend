"use client";

import { useState } from "react";
import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization, onceInOrganization } from "@/lib/browser-api";

type Quotation = Pick<Schema<"Quotation">, "id" | "version" | "supplier">;
type Props = Readonly<{ organizationId: string; quotation: Quotation }>;

function RecordForm({ organizationId, quotation, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  const [{ id, version }] = useState(quotation); // what the user saw when the dialog opened
  const record = () => {
    const params = { ...inOrganization(organizationId), path: { id } };
    return dataOf(browserApi().POST("/quotations/{id}/record", { params, body: { version } }));
  };
  return <ConfirmForm action="Finish entry" confirm={record} onSaved={onSaved} />;
}

export function RecordQuotation(props: Props) {
  return (
    <ActionDialog
      trigger={<Button>Finish entry</Button>}
      title="Is the quotation complete?"
      description="After this it can be compared and selected, but not edited. To correct it later, enter a new one."
    >
      {(close) => <RecordForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

/** Chooses the offer to order from. Choosing another one later replaces it, until there is an order. */
export function SelectQuotation({ organizationId, quotation: { id, supplier } }: Props) {
  return (
    <ReasonDialog
      trigger={
        <Button>
          Select <span className="sr-only">offer of {supplier.name}</span>
        </Button>
      }
      title={`Select the offer of ${supplier.name}?`}
      description="If it costs more than the request reserved, the difference is reserved now. Say why this is the best offer."
      action="Select offer"
      save={(reason, key) => {
        const params = { ...onceInOrganization(organizationId, key), path: { id } };
        return dataOf(browserApi().POST("/quotations/{id}/select", { params, body: { reason } }));
      }}
    />
  );
}

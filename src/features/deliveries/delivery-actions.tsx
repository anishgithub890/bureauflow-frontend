"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";

type Receipt = Pick<Schema<"Receipt">, "id" | "version" | "state">;
type Props = Readonly<{ organizationId: string; receipt: Receipt; editHref: string }>;

const paramsOf = (organizationId: string, id: string, key: string) => ({
  ...onceInOrganization(organizationId, key),
  path: { id },
});

type ConfirmProps = Omit<Props, "editHref"> & Readonly<{ onSaved: () => void }>;

function ConfirmDelivery({ organizationId, receipt, onSaved }: ConfirmProps) {
  const [{ id, version }] = useState(receipt); // what the user saw when the dialog opened
  const post = (key: string) => {
    const params = paramsOf(organizationId, id, key);
    return dataOf(browserApi().POST("/receipts/{id}/post", { params, body: { version } }));
  };
  return <ConfirmForm action="Confirm delivery" confirm={post} onSaved={onSaved} />;
}

/** The next steps for a delivery. Show them only to people who may receive goods. */
export function DeliveryActions({ organizationId, receipt, editHref }: Props) {
  if (receipt.state === "REVERSED") return null;
  if (receipt.state === "POSTED") {
    return (
      <ReasonDialog
        trigger={<Button variant="outline">Reverse delivery</Button>}
        title="Reverse this delivery?"
        description="Use this if it was recorded by mistake. Its goods count as not delivered again."
        action="Reverse delivery"
        isDestructive
        save={(reason, key) => {
          const params = paramsOf(organizationId, receipt.id, key);
          return dataOf(browserApi().POST("/receipts/{id}/reverse", { params, body: { reason } }));
        }}
      />
    );
  }
  return (
    <>
      <Button asChild variant="outline">
        <Link href={editHref}>Edit</Link>
      </Button>
      <ActionDialog
        trigger={<Button>Confirm delivery</Button>}
        title="Confirm this delivery?"
        description="The accepted goods can then be invoiced. You cannot edit the delivery afterwards."
      >
        {(close) => <ConfirmDelivery organizationId={organizationId} receipt={receipt} onSaved={close} />}
      </ActionDialog>
    </>
  );
}

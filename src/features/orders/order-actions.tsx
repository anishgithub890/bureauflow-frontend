"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionDialog, ConfirmForm, DialogForm } from "@/components/action-dialog";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, onceInOrganization } from "@/lib/browser-api";
import { useSave } from "@/lib/use-save";
import { EditOrder } from "./edit-order";

type CreateProps = Readonly<{ organizationId: string; quotationId: string; path: string }>;

function CreateForm({ organizationId, quotationId, path, onSaved }: CreateProps & Readonly<{ onSaved: () => void }>) {
  const router = useRouter();
  const creation = useSave(
    (_: undefined, key) => {
      const body = { quotation_id: quotationId };
      return dataOf(browserApi().POST("/purchase-orders", { params: onceInOrganization(organizationId, key), body }));
    },
    ({ id }) => {
      onSaved();
      router.push(`${path}/${id}`);
    },
  );
  return (
    <DialogForm
      action="Create order"
      change={creation}
      onSubmit={(event) => {
        event.preventDefault();
        creation.mutate(undefined);
      }}
    />
  );
}

/** Starts an order from the selected quotation. */
export function CreateOrder(props: CreateProps) {
  return (
    <ActionDialog
      trigger={<Button>Create order</Button>}
      title="Create an order from this quotation?"
      description="Lines and prices are copied and cannot be changed. You can still edit the delivery before you submit it."
    >
      {(close) => <CreateForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

type OrderProps = Readonly<{ organizationId: string; order: Schema<"PurchaseOrder"> }>;

const paramsOf = (organizationId: string, id: string, key: string) => ({
  ...onceInOrganization(organizationId, key),
  path: { id },
});

function SubmitForm({ organizationId, order, onSaved }: OrderProps & Readonly<{ onSaved: () => void }>) {
  const [{ id, version }] = useState(order); // what the user saw when the dialog opened
  const submit = (key: string) => {
    const params = paramsOf(organizationId, id, key);
    return dataOf(browserApi().POST("/purchase-orders/{id}/submit-for-approval", { params, body: { version } }));
  };
  return <ConfirmForm action="Submit for approval" confirm={submit} onSaved={onSaved} />;
}

function SubmitOrder(props: OrderProps) {
  return (
    <ActionDialog
      trigger={<Button>Submit for approval</Button>}
      title="Submit this order?"
      description="It needs a delivery date. You cannot edit it afterwards, unless it is rejected."
    >
      {(close) => <SubmitForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

function IssueOrder({ organizationId, order: { id } }: OrderProps) {
  const issue = (key: string) =>
    dataOf(browserApi().POST("/purchase-orders/{id}/issue", { params: paramsOf(organizationId, id, key) }));
  return (
    <ActionDialog
      trigger={<Button>Issue order</Button>}
      title="Issue this order?"
      description="It gets its number, and the money is committed. BureauFlow does not send it: print it, then send it to the supplier yourself."
    >
      {(close) => <ConfirmForm action="Issue order" confirm={issue} onSaved={close} />}
    </ActionDialog>
  );
}

function CloseOrder({ organizationId, order: { id } }: OrderProps) {
  const close = (key: string) =>
    dataOf(browserApi().POST("/purchase-orders/{id}/close", { params: paramsOf(organizationId, id, key) }));
  return (
    <ActionDialog
      trigger={<Button>Close order</Button>}
      title="Close this order?"
      description="Everything must be delivered, invoiced and paid. Closing says that nothing more will happen."
    >
      {(done) => <ConfirmForm action="Close order" confirm={close} onSaved={done} />}
    </ActionDialog>
  );
}

function CancelOrder({ organizationId, order: { id, state } }: OrderProps) {
  return (
    <ReasonDialog
      trigger={<Button variant="outline">Cancel order</Button>}
      title="Cancel this order?"
      description={
        state === "ISSUED"
          ? "The money becomes available again. The request stays ordered, so to buy this again you must raise a new request. Tell the supplier yourself."
          : "The request keeps its money and can be ordered again."
      }
      action="Cancel order"
      isDestructive
      save={(reason, key) => {
        const params = paramsOf(organizationId, id, key);
        return dataOf(browserApi().POST("/purchase-orders/{id}/cancel", { params, body: { reason } }));
      }}
    />
  );
}

function EndDelivery({ organizationId, order: { id } }: OrderProps) {
  return (
    <ReasonDialog
      trigger={<Button variant="outline">End delivery</Button>}
      title="End the delivery of this order?"
      description="Use this if the rest will not come any more. The money for it becomes available again. This cannot be undone."
      action="End delivery"
      isDestructive
      save={(reason, key) => {
        const params = paramsOf(organizationId, id, key);
        return dataOf(browserApi().POST("/purchase-orders/{id}/short-close", { params, body: { reason } }));
      }}
    />
  );
}

type Props = OrderProps & Readonly<{ canManage: boolean; canIssue: boolean }>;

/** The next steps that fit the state of an order and what the user may do. */
export function OrderActions({ canManage, canIssue, ...props }: Props) {
  const { state } = props.order;
  const isBeforeIssue = state === "DRAFT" || state === "PENDING_APPROVAL" || state === "APPROVED";
  return (
    <>
      {canManage && (isBeforeIssue || (state === "ISSUED" && canIssue)) && <CancelOrder {...props} />}
      {canManage && state === "DRAFT" && (
        <>
          <EditOrder {...props} />
          <SubmitOrder {...props} />
        </>
      )}
      {canIssue && state === "APPROVED" && <IssueOrder {...props} />}
      {canIssue && state === "PARTIALLY_RECEIVED" && <EndDelivery {...props} />}
      {canManage && state === "RECEIVED" && <CloseOrder {...props} />}
    </>
  );
}

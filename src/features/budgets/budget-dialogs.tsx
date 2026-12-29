"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, ConfirmForm, DialogForm } from "@/components/action-dialog";
import { FormField, SelectField, TextAreaField } from "@/components/form-field";
import { ReasonDialog } from "@/components/reason-dialog";
import { RowButton } from "@/components/row-button";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization, onceInOrganization } from "@/lib/browser-api";
import { amount, choice, requiredText } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";
import { describeAdjustment } from "./describe-adjustment";

type Option = Readonly<{ value: string; label: string }>;
type AddProps = Readonly<{
  organizationId: string;
  /** Address of the budget list */
  path: string;
  projects: readonly Option[];
  categories: readonly Option[];
}>;

const budgetInput = z.object({ projectId: choice, categoryId: choice });

function BudgetForm({
  organizationId,
  path,
  projects,
  categories,
  onSaved,
}: AddProps & Readonly<{ onSaved: () => void }>) {
  const router = useRouter();
  const form = useForm({ resolver: zodResolver(budgetInput), defaultValues: { projectId: "", categoryId: "" } });
  const { errors } = form.formState;
  const creation = useSave(
    ({ projectId, categoryId }: z.infer<typeof budgetInput>) => {
      const body = { project_id: projectId, cost_category_id: categoryId };
      return dataOf(browserApi().POST("/budgets", { params: inOrganization(organizationId), body }));
    },
    ({ id }) => {
      onSaved();
      router.push(`${path}/${id}`);
    },
  );
  return (
    <DialogForm action="Add budget" change={creation} onSubmit={form.handleSubmit((values) => creation.mutate(values))}>
      <SelectField
        id="project"
        label="Project"
        placeholder="Choose a project"
        options={projects}
        error={errors.projectId?.message}
        {...form.register("projectId")}
      />
      <SelectField
        id="category"
        label="Cost category"
        placeholder="Choose a category"
        options={categories}
        error={errors.categoryId?.message}
        {...form.register("categoryId")}
      />
    </DialogForm>
  );
}

export function AddBudget(props: AddProps) {
  return (
    <ActionDialog
      trigger={<Button>Add budget</Button>}
      title="Add a budget"
      description="One budget covers one cost category of a project. It starts at zero; you propose the amount next."
    >
      {(close) => <BudgetForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

const DIRECTIONS = ["increase", "decrease"] as const;
type Direction = (typeof DIRECTIONS)[number];

const adjustmentInput = z.object({
  direction: z.enum(DIRECTIONS),
  amount: amount(),
  reason: requiredText(1000),
});

type BudgetProps = Readonly<{ organizationId: string; budgetId: string }>;

function AdjustmentForm({ organizationId, budgetId, onSaved }: BudgetProps & Readonly<{ onSaved: () => void }>) {
  const form = useForm({
    resolver: zodResolver(adjustmentInput),
    defaultValues: { direction: "increase" as Direction, amount: "", reason: "" },
  });
  const { errors } = form.formState;
  const proposal = useSave((values: z.output<typeof adjustmentInput>, key) => {
    const params = { ...onceInOrganization(organizationId, key), path: { id: budgetId } };
    const signed = values.direction === "increase" ? values.amount : -values.amount;
    const body = { amount_minor: signed, reason: values.reason };
    return dataOf(browserApi().POST("/budgets/{id}/adjustments", { params, body }));
  }, onSaved);
  return (
    <DialogForm
      action="Send for approval"
      change={proposal}
      onSubmit={form.handleSubmit((values) => proposal.mutate(values))}
    >
      <SelectField
        id="direction"
        label="Change"
        options={[
          { value: "increase", label: "Increase" },
          { value: "decrease", label: "Decrease" },
        ]}
        {...form.register("direction")}
      />
      <FormField
        id="amount"
        label="Amount (AED)"
        inputMode="decimal"
        autoComplete="off"
        error={errors.amount?.message}
        {...form.register("amount")}
      />
      <TextAreaField id="reason" label="Reason" error={errors.reason?.message} {...form.register("reason")} />
    </DialogForm>
  );
}

export function ProposeAdjustment(props: BudgetProps) {
  return (
    <ActionDialog
      trigger={<Button>Propose change</Button>}
      title="Propose a budget change"
      description="Someone else must approve it before the budget changes."
    >
      {(close) => <AdjustmentForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

type DecideProps = Readonly<{
  organizationId: string;
  adjustment: Pick<Schema<"BudgetAdjustment">, "id" | "amount_minor">;
}>;

/** The buttons of the second person, who approves or rejects a proposed change. */
export function DecideAdjustment({ organizationId, adjustment }: DecideProps) {
  const change = describeAdjustment(adjustment.amount_minor);
  const subject = change.charAt(0).toLowerCase() + change.slice(1);
  const paramsWith = (key: string) => ({
    ...onceInOrganization(organizationId, key),
    path: { id: adjustment.id },
  });
  return (
    <>
      <ActionDialog
        trigger={<RowButton action="Approve" subject={subject} />}
        title={`Approve the ${subject}?`}
        description="The budget changes at once. To undo it later, someone must propose the opposite change."
      >
        {(close) => (
          <ConfirmForm
            action="Approve change"
            onSaved={close}
            confirm={(key) =>
              dataOf(browserApi().POST("/budget-adjustments/{id}/approve", { params: paramsWith(key) }))
            }
          />
        )}
      </ActionDialog>
      <ReasonDialog
        trigger={<RowButton action="Reject" subject={subject} />}
        title={`Reject the ${subject}?`}
        description="The budget stays as it is. The person who proposed the change sees your reason."
        action="Reject change"
        isDestructive
        save={(reason, key) =>
          dataOf(browserApi().POST("/budget-adjustments/{id}/reject", { params: paramsWith(key), body: { reason } }))
        }
      />
    </>
  );
}

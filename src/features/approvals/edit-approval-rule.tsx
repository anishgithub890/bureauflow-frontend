"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUp } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { FormField, SelectField } from "@/components/form-field";
import { LineGroup } from "@/components/line-group";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { requiredText } from "@/lib/form-values";
import { ROLES } from "@/lib/roles";
import { useSave } from "@/lib/use-save";
import { RULE_SUBJECTS } from "./rule-subjects";

/** The roles that may decide. The API refuses others. */
const APPROVER_ROLES = ["project_manager", "finance_approver"] as const;
const MOST_STEPS = 10;

const ruleInput = z.object({
  steps: z.array(z.object({ name: requiredText(100), role: z.enum(APPROVER_ROLES) })),
});
type Rule = z.infer<typeof ruleInput>;

type Props = Readonly<{ organizationId: string; workflow: Schema<"Workflow"> }>;

function RuleForm({ organizationId, workflow, onSaved }: Props & Readonly<{ onSaved: () => void }>) {
  const form = useForm({ resolver: zodResolver(ruleInput), defaultValues: { steps: workflow.steps as Rule["steps"] } });
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "steps" });
  const change = useSave((body: Rule) => {
    const params = { ...inOrganization(organizationId), path: { id: workflow.id } };
    return dataOf(browserApi().POST("/workflows/{id}/versions", { params, body }));
  }, onSaved);
  return (
    <DialogForm action="Save rule" change={change} onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      {fields.map((field, index) => (
        <LineGroup
          key={field.id}
          legend={`Step ${index + 1}`}
          onRemove={fields.length > 1 ? () => remove(index) : undefined}
          actions={
            index > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move step ${index + 1} up`}
                onClick={() => move(index, index - 1)}
              >
                <ArrowUp aria-hidden />
              </Button>
            )
          }
        >
          <FormField
            id={`step-${index}-name`}
            label="Name"
            error={form.formState.errors.steps?.[index]?.name?.message}
            {...form.register(`steps.${index}.name`)}
          />
          <SelectField
            id={`step-${index}-role`}
            label="Decided by"
            options={APPROVER_ROLES.map((role) => ({ value: role, label: ROLES[role].label }))}
            {...form.register(`steps.${index}.role`)}
          />
        </LineGroup>
      ))}
      {fields.length < MOST_STEPS && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => append({ name: "", role: "project_manager" })}
        >
          Add step
        </Button>
      )}
    </DialogForm>
  );
}

export function EditApprovalRule(props: Props) {
  const subject = RULE_SUBJECTS[props.workflow.subject_type];
  return (
    <ActionDialog
      trigger={
        <Button variant="outline">
          Change <span className="sr-only">approval of {subject}</span>
        </Button>
      }
      title={`Approval of ${subject}`}
      description="Steps are decided one after the other. The new rule applies only to documents submitted from now on."
    >
      {(close) => <RuleForm {...props} onSaved={close} />}
    </ActionDialog>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactElement } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ActionDialog, DialogForm } from "@/components/action-dialog";
import { TextAreaField } from "@/components/form-field";
import { optionalText, reasonInput } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";

const commentInput = z.object({ reason: optionalText(1000) });

type FormProps = Readonly<{
  /** What the main button says */
  action: string;
  save: (reason: string, idempotencyKey: string) => Promise<unknown>;
  isDestructive?: boolean;
  isOptional?: boolean;
}>;

function ReasonForm({ action, save, isDestructive, isOptional, onSaved }: FormProps & { onSaved: () => void }) {
  const form = useForm({
    resolver: zodResolver(isOptional ? commentInput : reasonInput),
    defaultValues: { reason: "" },
  });
  const change = useSave(save, onSaved);
  return (
    <DialogForm
      action={action}
      change={change}
      isDestructive={isDestructive}
      onSubmit={form.handleSubmit(({ reason }) => change.mutate(reason))}
    >
      <TextAreaField
        id="reason"
        label={isOptional ? "Comment (optional)" : "Reason"}
        error={form.formState.errors.reason?.message}
        {...form.register("reason")}
      />
    </DialogForm>
  );
}

type Props = FormProps & Readonly<{ trigger: ReactElement; title: string; description: string }>;

/** Asks why before it makes a change. The reason is kept in the document's history. */
export function ReasonDialog({ trigger, title, description, ...form }: Props) {
  return (
    <ActionDialog trigger={trigger} title={title} description={description}>
      {(close) => <ReasonForm {...form} onSaved={close} />}
    </ActionDialog>
  );
}

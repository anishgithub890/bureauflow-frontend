"use client";

import { useState, type FormEventHandler, type ReactElement, type ReactNode } from "react";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSave } from "@/lib/use-save";

type DialogProps = Readonly<{
  trigger: ReactElement;
  title: string;
  description: string;
  children: (close: () => void) => ReactNode;
}>;

/** A button that opens a dialog. The content starts fresh each time. */
export function ActionDialog({ trigger, title, description, children }: DialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle className="pr-6 leading-tight">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children(() => setIsOpen(false))}
      </DialogContent>
    </Dialog>
  );
}

type FormProps = Readonly<{
  /** What the main button says */
  action: string;
  change: Readonly<{ isPending: boolean; error: unknown }>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  isDestructive?: boolean;
  children?: ReactNode;
}>;

/** The form inside an ActionDialog: the error, the fields, then "Cancel" and the main button. */
export function DialogForm({ action, change, onSubmit, isDestructive = false, children }: FormProps) {
  return (
    <form noValidate className="grid gap-6" onSubmit={onSubmit}>
      <ProblemAlert error={change.error} />
      {children}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button type="submit" variant={isDestructive ? "destructive" : "default"} disabled={change.isPending}>
          {change.isPending ? "Saving…" : action}
        </Button>
      </DialogFooter>
    </form>
  );
}

type ConfirmProps = Readonly<{
  action: string;
  /** Makes the change. The key stops it from happening twice. */
  confirm: (idempotencyKey: string) => Promise<unknown>;
  onSaved: () => void;
  isDestructive?: boolean;
}>;

/** The content of an ActionDialog that only asks "are you sure?". */
export function ConfirmForm({ action, confirm, onSaved, isDestructive }: ConfirmProps) {
  const change = useSave((_: undefined, key) => confirm(key), onSaved);
  return (
    <DialogForm
      action={action}
      isDestructive={isDestructive}
      change={change}
      onSubmit={(event) => {
        event.preventDefault();
        change.mutate(undefined);
      }}
    />
  );
}

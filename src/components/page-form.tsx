import Link from "next/link";
import type { FormEventHandler, ReactNode } from "react";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";

type Props = Readonly<{
  action: string;
  change: Readonly<{ isPending: boolean; isSuccess: boolean; error: unknown }>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Where "Cancel" leads */
  cancelHref: string;
  children: ReactNode;
}>;

/** A form that fills a page. The error stands beside the button, where the user is looking. */
export function PageForm({ action, change, onSubmit, cancelHref, children }: Props) {
  const isBusy = change.isPending || change.isSuccess; // after saving, the next page is still loading
  return (
    <form noValidate className="grid gap-8" onSubmit={onSubmit}>
      {children}
      <ProblemAlert error={change.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isBusy}>
          {isBusy ? "Saving…" : action}
        </Button>
        <Button asChild variant="outline">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

/** Fields side by side on a wide screen. */
export function FieldGrid({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="grid gap-6 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

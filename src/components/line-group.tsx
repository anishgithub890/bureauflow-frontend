import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = Readonly<{
  /** For example "Line 2" */
  legend: string;
  /** Leave it out if this item must stay */
  onRemove?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}>;

/** One item of a list that is edited in a form, such as a line of a requisition. */
export function LineGroup({ legend, onRemove, actions, children }: Props) {
  return (
    <fieldset className="grid gap-4 rounded-lg border bg-card p-4">
      <legend className="sr-only">{legend}</legend>
      <div className="flex items-center justify-between gap-3">
        <p aria-hidden className="text-sm font-semibold">
          {legend}
        </p>
        <div className="flex gap-1">
          {actions}
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${legend.toLowerCase()}`}
              onClick={onRemove}
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {children}
    </fieldset>
  );
}

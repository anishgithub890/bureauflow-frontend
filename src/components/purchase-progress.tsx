import { cn } from "cn";
import { ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { STAGES, type Stage } from "@/lib/next-step";

/** Shows how far a purchase is. The request and its order show the same line. */
export function PurchaseProgress({ stage }: Readonly<{ stage: Stage }>) {
  if (!stage) return null;
  const current = stage === "Done" ? STAGES.length : STAGES.indexOf(stage);
  return (
    <ol aria-label="Progress of this purchase" className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-6">
      {STAGES.map((name, index) => {
        const isDone = index < current;
        const isCurrent = index === current;
        return (
          <li
            key={name}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5 border-t-4 pt-2 text-sm",
              isDone && "border-primary",
              isCurrent && "border-primary font-semibold",
              !isDone && !isCurrent && "border-border text-muted-foreground",
            )}
          >
            {isDone && <Check aria-hidden className="size-4 shrink-0 text-primary" />}
            {isCurrent && <ArrowRight aria-hidden className="size-4 shrink-0 text-primary" />}
            <span>
              {name}
              {isDone && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** One sentence that says what this user should do now. */
export function NextStep({ children }: Readonly<{ children: ReactNode }>) {
  if (!children) return null;
  return (
    <p className="rounded-lg border-l-4 border-primary bg-accent px-4 py-3">
      <span className="font-semibold">What to do next</span>
      <span className="block">{children}</span>
    </p>
  );
}

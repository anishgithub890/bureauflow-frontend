import { cn } from "cn";

const TONES = {
  neutral: "border-border bg-muted text-foreground",
  active: "border-primary/30 bg-accent text-primary",
  done: "border-primary bg-primary text-primary-foreground",
  problem: "border-destructive/40 bg-card text-destructive",
} as const;

export type Status = Readonly<{ label: string; tone: keyof typeof TONES }>;

/** Where a document stands. The words carry the meaning; the color only helps to find it. */
export function StatusBadge({ label, tone }: Status) {
  return (
    <span className={cn("inline-block rounded-sm border px-1.5 py-0.5 text-xs font-medium", TONES[tone])}>{label}</span>
  );
}

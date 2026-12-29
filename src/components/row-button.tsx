import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "children"> & Readonly<{ action: string; subject: string }>;

/** A small button in a list row. Screen readers also hear which row it belongs to. */
export function RowButton({ action, subject, ...button }: Props) {
  return (
    <Button variant="outline" size="sm" {...button}>
      {action} <span className="sr-only">{subject}</span>
    </Button>
  );
}

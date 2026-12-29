import { Alert, AlertDescription } from "@/components/ui/alert";
import { describeError } from "@/lib/browser-api";

/** Explains why a change failed. Shows nothing without an error. */
export function ProblemAlert({ error }: Readonly<{ error: unknown }>) {
  if (!error) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{describeError(error)}</AlertDescription>
    </Alert>
  );
}

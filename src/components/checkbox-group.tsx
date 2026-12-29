import { useId } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

type CheckboxProps = Readonly<{
  label: string;
  help?: string;
  /** What this choice adds to its group. Leave it out for a single yes-or-no checkbox. */
  value?: string;
  field: UseFormRegisterReturn;
}>;
type Option = Readonly<{ value: string; label: string; help?: string }>;

export function Checkbox({ value, label, help, field }: CheckboxProps) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        {...field}
        id={id}
        type="checkbox"
        value={value}
        aria-describedby={help && `${id}-help`}
        className="mt-0.5 size-4 shrink-0 accent-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <div className="grid min-w-0 gap-0.5 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {help && (
          <p id={`${id}-help`} className="break-words text-muted-foreground">
            {help}
          </p>
        )}
      </div>
    </div>
  );
}

type GroupProps = Readonly<{
  legend: string;
  options: readonly Option[];
  field: UseFormRegisterReturn;
  error?: string;
}>;

/** Several choices under one label. The error is announced with the group. */
export function CheckboxGroup({ legend, options, field, error }: GroupProps) {
  const errorId = useId();
  return (
    <fieldset className="grid gap-3" aria-describedby={error && errorId}>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      {options.map((option) => (
        <Checkbox key={option.value} {...option} field={field} />
      ))}
      {error && (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type FrameProps = Readonly<{ id: string; label: string; help?: string; error?: string }>;
type Option = Readonly<{ value: string; label: string }>;

/** The label, help and error around a field. All three are announced by screen readers. */
function FieldFrame({ id, label, help, error, children }: FrameProps & Readonly<{ children: ReactNode }>) {
  return (
    <div className="grid min-w-0 content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted-foreground">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function describe({ id, help, error }: FrameProps) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ");
  return { id, "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined };
}

export function FormField({ id, label, help, error, ...input }: ComponentProps<"input"> & FrameProps) {
  const frame = { id, label, help, error };
  return (
    <FieldFrame {...frame}>
      <Input {...describe(frame)} {...input} />
    </FieldFrame>
  );
}

export function TextAreaField({ id, label, help, error, ...input }: ComponentProps<"textarea"> & FrameProps) {
  const frame = { id, label, help, error };
  return (
    <FieldFrame {...frame}>
      <Textarea {...describe(frame)} {...input} />
    </FieldFrame>
  );
}

type SelectProps = ComponentProps<"select"> &
  FrameProps &
  Readonly<{ options: readonly Option[]; placeholder?: string }>;

/** A list with one choice. The placeholder is the empty choice. */
export function SelectField({ id, label, help, error, options, placeholder, ...input }: SelectProps) {
  const frame = { id, label, help, error };
  return (
    <FieldFrame {...frame}>
      <Select {...describe(frame)} {...input}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </FieldFrame>
  );
}

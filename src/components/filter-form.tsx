import Form from "next/form";
import Link from "next/link";
import { SelectField, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";

type Filter = Readonly<{
  name: string;
  label: string;
  value?: string;
  options: readonly Readonly<{ value: string; label: string }>[];
  /** Always has a value, so there is no "All" */
  isRequired?: boolean;
}>;
type Props = Readonly<{
  path: string;
  search?: Readonly<{ label: string; value?: string }>;
  filters?: readonly Filter[];
}>;

/** Search and filters above a list. They live in the address, so a filtered list can be shared or reloaded. */
export function FilterForm({ path, search, filters = [] }: Props) {
  const isFiltered = Boolean(search?.value) || filters.some(({ value, isRequired }) => value && !isRequired);
  return (
    // The key resets the fields when the address changes, for example after "Clear".
    <Form
      key={JSON.stringify([search?.value, filters.map(({ value }) => value)])}
      action={path}
      className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
    >
      {search && (
        <div className="col-span-2 sm:w-64">
          <FormField
            id="filter-q"
            name="q"
            type="search"
            label={search.label}
            maxLength={100}
            defaultValue={search.value}
          />
        </div>
      )}
      {filters.map(({ name, label, value, options, isRequired }) => (
        <div key={name} className="sm:w-48">
          <SelectField
            id={`filter-${name}`}
            name={name}
            label={label}
            placeholder={isRequired ? undefined : "All"}
            options={options}
            defaultValue={value}
          />
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="submit" variant="outline">
          Show
        </Button>
        {isFiltered && (
          <Button asChild variant="ghost">
            <Link href={path}>Clear</Link>
          </Button>
        )}
      </div>
    </Form>
  );
}

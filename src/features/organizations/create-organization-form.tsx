"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";
import { ApiProblem, browserApi, dataOf } from "@/lib/browser-api";
import { goTo } from "@/lib/go-to";
import { organizationPath } from "@/lib/sections";
import { organizationInput, suggestSlug, type OrganizationInput } from "./organization-input";

const isTaken = (error: unknown) => error instanceof ApiProblem && error.problem.code === "duplicate";

const createOrganization = (body: OrganizationInput) => dataOf(browserApi().POST("/organizations", { body }));

export function CreateOrganizationForm() {
  const form = useForm<OrganizationInput>({
    resolver: zodResolver(organizationInput),
    defaultValues: { name: "", slug: "" },
  });
  const { errors, dirtyFields } = form.formState;
  const isSlugTyped = Boolean(dirtyFields.slug);

  const creation = useMutation({
    mutationFn: createOrganization,
    onSuccess: ({ slug }) => goTo(organizationPath(slug)),
    onError: (error) => {
      if (isTaken(error)) {
        form.setError("slug", { message: "This short name is already taken. Choose another." }, { shouldFocus: true });
      }
    },
  });

  const name = form.register("name", {
    onChange: (event: { target: { value: string } }) => {
      if (!isSlugTyped) form.setValue("slug", suggestSlug(event.target.value));
    },
  });

  return (
    <form noValidate className="grid gap-6" onSubmit={form.handleSubmit((values) => creation.mutate(values))}>
      <ProblemAlert error={isTaken(creation.error) ? null : creation.error} />
      <FormField id="name" label="Company name" autoComplete="organization" error={errors.name?.message} {...name} />
      <FormField
        id="slug"
        label="Short name"
        help="Used in web addresses. Use lowercase letters, numbers and hyphens."
        autoCapitalize="none"
        spellCheck={false}
        error={errors.slug?.message}
        {...form.register("slug")}
      />
      <Button type="submit" size="lg" disabled={creation.isPending || creation.isSuccess}>
        {creation.isPending || creation.isSuccess ? "Creating…" : "Create organization"}
      </Button>
    </form>
  );
}

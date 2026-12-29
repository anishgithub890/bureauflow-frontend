"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { components } from "@/generated/api";
import { organizationPath } from "@/lib/sections";

type Organization = components["schemas"]["Organization"];
type Props = Readonly<{ current: Organization; organizations: readonly Organization[] }>;

export function OrganizationMenu({ current, organizations }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="min-w-0 shrink">
          <span className="truncate">{current.name}</span>
          <ChevronsUpDown aria-hidden className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-80 min-w-56">
        <DropdownMenuLabel>Organizations</DropdownMenuLabel>
        {organizations.map(({ id, name, slug }) => (
          // Plain links: a full page load leaves nothing of the other organization in memory.
          <DropdownMenuItem key={id} asChild>
            <a href={organizationPath(slug)}>
              <span className="truncate">{name}</span>
              {id === current.id && <Check aria-label="(current)" className="ml-auto" />}
            </a>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/onboarding">New organization</a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

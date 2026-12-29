"use client";

import { CircleUser } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { goTo } from "@/lib/go-to";
import { logOut } from "@/lib/log-out";

export type ShellUser = Readonly<{ name: string; email: string }>;

export function UserMenu({ user }: Readonly<{ user: ShellUser }>) {
  const [hasFailed, setHasFailed] = useState(false);
  const handleLogOut = () => {
    setHasFailed(false);
    logOut().then(goTo, () => setHasFailed(true));
  };

  return (
    <>
      {hasFailed && (
        <p role="alert" className="text-sm font-medium text-destructive">
          Logout failed. You are still logged in. Please try again.
        </p>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost">
            <CircleUser aria-hidden />
            <span className="max-w-40 truncate max-sm:sr-only">{user.name}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuLabel className="grid">
            {user.name}
            <span className="font-normal text-muted-foreground">{user.email}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={handleLogOut}>Log out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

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

export type ShellUser = Readonly<{ name: string; email: string }>;

/** Ends the session and returns the login page to show, with the right message. */
async function logOut(): Promise<string> {
  const response = await fetch("/api/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error(`Logout answered ${response.status}`);
  const { result } = (await response.json()) as { result: "complete" | "local-only" };
  return `/login?notice=${result === "complete" ? "logged_out" : "logged_out_partly"}`;
}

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

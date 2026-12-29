import type { ReactNode } from "react";
import type { components } from "@/generated/api";
import { NotificationBell } from "@/features/notifications/notification-bell";
import type { SectionKey } from "@/lib/sections";
import { MainNavigation } from "./main-navigation";
import { MobileNavigation } from "./mobile-navigation";
import { OrganizationMenu } from "./organization-menu";
import { UserMenu, type ShellUser } from "./user-menu";

type Organization = components["schemas"]["Organization"];
type Props = Readonly<{
  user: ShellUser;
  organization: Organization;
  organizations: readonly Organization[];
  sections: readonly SectionKey[];
  children: ReactNode;
}>;

/** The frame around every page of an organization. */
export function AppShell({ user, organization, organizations, sections, children }: Props) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr] print:block">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <aside className="hidden bg-sidebar text-sidebar-foreground lg:block print:hidden">
        <div className="sticky top-0 px-3 py-5">
          <p className="mb-6 px-3 text-lg font-semibold tracking-tight">BureauFlow</p>
          <MainNavigation slug={organization.slug} sections={sections} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex min-h-14 items-center gap-2 border-b bg-card px-3 lg:px-6 print:hidden">
          <MobileNavigation slug={organization.slug} sections={sections} />
          <OrganizationMenu current={organization} organizations={organizations} />
          <div className="ml-auto flex items-center gap-1 lg:gap-3">
            <NotificationBell organizationId={organization.id} slug={organization.slug} />
            <UserMenu user={user} />
          </div>
        </header>
        <main
          id="content"
          tabIndex={-1}
          className="w-full max-w-6xl flex-1 px-4 py-8 outline-none lg:px-10 lg:py-10 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

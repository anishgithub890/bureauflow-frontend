"use client";

import {
  Building2,
  ChartColumn,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  ReceiptText,
  ScrollText,
  ShoppingCart,
  Stamp,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { organizationPath, SECTIONS, type SectionKey } from "@/lib/sections";

const ICONS: Record<SectionKey | "dashboard", LucideIcon> = {
  dashboard: LayoutDashboard,
  requisitions: ClipboardList,
  approvals: Stamp,
  "purchase-orders": ShoppingCart,
  invoices: ReceiptText,
  suppliers: Truck,
  projects: FolderKanban,
  budgets: Wallet,
  reports: ChartColumn,
  members: Users,
  company: Building2,
  "approval-rules": ListChecks,
  "audit-log": ScrollText,
};

type Props = Readonly<{ slug: string; sections: readonly SectionKey[]; onNavigate?: () => void }>;

export function MainNavigation({ slug, sections, onNavigate }: Props) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="grid gap-1">
        {(["dashboard", ...sections] as const).map((page) => {
          const href = organizationPath(slug, page);
          const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
          const Icon = ICONS[page];
          return (
            <li key={page}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={isCurrent ? "page" : undefined}
                className="flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-sidebar-muted outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-foreground"
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                {page === "dashboard" ? "Dashboard" : SECTIONS[page].label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

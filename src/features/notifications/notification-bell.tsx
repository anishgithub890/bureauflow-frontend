"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { browserApi, inOrganization } from "@/lib/browser-api";

const CHECK_EVERY = 60_000;
const ACTIVE_FOR = 5 * 60_000;
const SIGNS_OF_LIFE = ["pointerdown", "keydown", "scroll"] as const;
const MOST_SHOWN = 99;

export const unreadKey = (organizationId: string) => ["unread-notifications", organizationId];

async function loadUnread(organizationId: string): Promise<number> {
  const params = { ...inOrganization(organizationId), query: { unread: true, limit: 1 } };
  const { data } = await browserApi().GET("/notifications", { params });
  if (!data) throw new Error("The number of notifications is unknown");
  return data.meta.unread_count;
}

/** Every check extends the login. So it runs only while someone is really using the page. */
function useCheckWhileActive(organizationId: string) {
  const client = useQueryClient();
  const lastSign = useRef(0);
  useEffect(() => {
    lastSign.current = Date.now();
    const remember = () => {
      lastSign.current = Date.now();
    };
    const check = () => {
      const isActive = document.visibilityState === "visible" && Date.now() - lastSign.current < ACTIVE_FOR;
      if (isActive) void client.invalidateQueries({ queryKey: unreadKey(organizationId) });
    };
    SIGNS_OF_LIFE.forEach((sign) => window.addEventListener(sign, remember, { passive: true }));
    const timer = window.setInterval(check, CHECK_EVERY);
    return () => {
      SIGNS_OF_LIFE.forEach((sign) => window.removeEventListener(sign, remember));
      window.clearInterval(timer);
    };
  }, [client, organizationId]);
}

/** Leads to the notifications and shows how many are new. */
export function NotificationBell({ organizationId, slug }: Readonly<{ organizationId: string; slug: string }>) {
  const { data: unread = 0 } = useQuery({
    queryKey: unreadKey(organizationId),
    queryFn: () => loadUnread(organizationId),
    retry: false,
    staleTime: CHECK_EVERY / 2,
  });
  useCheckWhileActive(organizationId);
  const href = `/o/${slug}/notifications`;
  const isCurrent = usePathname() === href;
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link
        href={href}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-current={isCurrent ? "page" : undefined}
      >
        <Bell aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 font-semibold text-primary-foreground tabular-nums"
          >
            {unread > MOST_SHOWN ? `${MOST_SHOWN}+` : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}

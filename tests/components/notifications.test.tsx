import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { MarkAllRead, NotificationRow } from "@/features/notifications/notification-row";
import type { Schema } from "@/lib/api-types";
import { answerWith, renderApp, send, sentRequest } from "../support/api-calls";
import { press } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
let pathname = "/o/acme/dashboard";
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => pathname }));

const MINUTE = 60_000;
const countAnswer = (count: number) => async () =>
  Response.json({ data: [], meta: { next_cursor: null, unread_count: count } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  pathname = "/o/acme/dashboard";
});
afterEach(() => vi.useRealTimers());

test("the bell says how many are unread", async () => {
  send.mockImplementation(countAnswer(3));
  renderApp(<NotificationBell organizationId="org-1" slug="acme" />);
  const bell = await screen.findByRole("link", { name: "Notifications, 3 unread" });
  expect(bell).toHaveAttribute("href", "/o/acme/notifications");
  expect(send.mock.calls[0]![0].headers.get("x-organization-id")).toBe("org-1");
});

test("a failed check only hides the number", async () => {
  send.mockRejectedValue(new Error("offline"));
  renderApp(<NotificationBell organizationId="org-1" slug="acme" />);
  await vi.waitFor(() => expect(send).toHaveBeenCalled());
  expect(screen.getByRole("link", { name: "Notifications" })).toBeVisible();
});

test("asks again every minute, but not when nobody is there: that would keep the login alive", async () => {
  vi.useFakeTimers();
  send.mockImplementation(countAnswer(0));
  renderApp(<NotificationBell organizationId="org-1" slug="acme" />);
  const pass = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));
  await pass(1);
  expect(send).toHaveBeenCalledTimes(1);
  await pass(2 * MINUTE);
  expect(send).toHaveBeenCalledTimes(3);

  await pass(30 * MINUTE);
  const whenIdle = send.mock.calls.length;
  expect(whenIdle).toBeLessThanOrEqual(6); // stops five minutes after the last sign of life
  await pass(30 * MINUTE);
  expect(send).toHaveBeenCalledTimes(whenIdle);

  window.dispatchEvent(new Event("pointerdown"));
  await pass(MINUTE);
  expect(send).toHaveBeenCalledTimes(whenIdle + 1);
});

const notification = {
  id: "n-1",
  kind: "APPROVAL_NEEDED",
  title: "Requisition PR-1 needs your approval",
  subject_type: "REQUISITION",
  subject_id: "r-1",
  created_at: "2027-01-01T08:00:00Z",
} as Schema<"Notification">;

test("opening a notification marks it as read", async () => {
  answerWith({});
  const user = renderApp(<NotificationRow organizationId="org-1" slug="acme" notification={notification} />);
  const link = screen.getByRole("link", { name: /needs your approval/ });
  expect(link).toHaveAttribute("href", "/o/acme/requisitions/r-1");
  expect(screen.getByText("New")).toBeVisible();
  link.addEventListener("click", (event) => event.preventDefault());
  await user.click(link);
  expect(await sentRequest()).toMatchObject({ call: "POST /notifications/n-1/read", organization: "org-1" });
});

test("one that was read is not sent again", async () => {
  const read = { ...notification, read_at: "2027-01-02T08:00:00Z" };
  const user = renderApp(<NotificationRow organizationId="org-1" slug="acme" notification={read} />);
  const link = screen.getByRole("link");
  link.addEventListener("click", (event) => event.preventDefault());
  await user.click(link);
  expect(send).not.toHaveBeenCalled();
  expect(screen.queryByText("New")).toBeNull();
});

test("marks all as read", async () => {
  answerWith({ read_count: 2 });
  const user = renderApp(<MarkAllRead organizationId="org-1" />);
  await press(user, "Mark all as read");
  await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
  expect(await sentRequest()).toMatchObject({ call: "POST /notifications/read-all" });
});

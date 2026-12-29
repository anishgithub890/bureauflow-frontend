import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AppShell } from "@/features/shell/app-shell";
import { goTo } from "@/lib/go-to";
import { renderApp, send } from "../support/api-calls";

let pathname = "/o/acme/projects";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/lib/go-to", () => ({ goTo: vi.fn() }));

const acme = { id: "1", name: "Acme Trading", slug: "acme" };
const noor = { id: "2", name: "Al Noor", slug: "al-noor" };

function setup() {
  return renderApp(
    <AppShell
      user={{ name: "Amira Demo", email: "amira@example.test" }}
      organization={acme}
      organizations={[acme, noor]}
      sections={["projects", "members"]}
    >
      <h1>Page</h1>
    </AppShell>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  send.mockResolvedValue(Response.json({ data: [], meta: { unread_count: 0 } }));
  pathname = "/o/acme/projects";
});

describe("AppShell", () => {
  test("lists only the allowed sections and marks the current one", () => {
    setup();
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Dashboard", "Projects", "Members"]);
    expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Members" })).toHaveAttribute("href", "/o/acme/members");
    expect(nav.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  test("offers a way to skip the menu", () => {
    setup();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "content");
  });

  test("the phone menu opens with the same sections", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = within(await screen.findByRole("dialog"));
    expect(menu.getByRole("link", { name: "Projects" })).toBeVisible();
    expect(menu.queryByRole("link", { name: "Budgets" })).toBeNull();
  });

  test("switches organization", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Acme Trading/ }));
    expect(await screen.findByRole("menuitem", { name: "Al Noor" })).toHaveAttribute("href", "/o/al-noor/dashboard");
    expect(screen.getByRole("menuitem", { name: "New organization" })).toHaveAttribute("href", "/onboarding");
  });

  test.each([
    ["complete", "/login?notice=logged_out"],
    ["local-only", "/login?notice=logged_out_partly"],
  ])("a %s logout goes to %s", async (result, target) => {
    const send = vi.fn(async () => Response.json({ result }));
    vi.stubGlobal("fetch", send);
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Amira Demo/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Log out" }));
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith(target));
    expect(send).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
  });

  test("says so when logout fails", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Amira Demo/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Log out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/still logged in/);
    expect(goTo).not.toHaveBeenCalled();
  });
});

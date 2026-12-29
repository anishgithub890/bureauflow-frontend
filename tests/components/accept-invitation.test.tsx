import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AcceptInvitation } from "@/features/invitations/accept-invitation";
import { KeepInvitation } from "@/features/invitations/keep-invitation";
import { goTo } from "@/lib/go-to";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";

vi.mock("@/lib/go-to", () => ({ goTo: vi.fn() }));
const token = "t".repeat(43);
const accept = () => screen.getByRole("button", { name: "Accept invitation" });
const show = () =>
  renderApp(
    <>
      <KeepInvitation />
      <AcceptInvitation email="bilal@example.test" />
    </>,
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  sessionStorage.clear();
  window.history.replaceState(null, "", `/invitations/accept#token=${token}`);
});

describe("accepting an invitation", () => {
  test("takes the token out of the address, joins and opens the organization", async () => {
    answerWith({ id: "1", name: "Acme", slug: "acme" });
    const user = show();
    expect(window.location.hash).toBe("");
    await user.click(accept());
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith("/o/acme/dashboard"));
    expect(await sentRequest()).toMatchObject({ call: "POST /invitations/accept", body: { token } });
    expect(sessionStorage).toHaveLength(0);
  });

  test("still knows the token after the user went away to log in", async () => {
    renderApp(<KeepInvitation />);
    answerWith({ id: "1", name: "Acme", slug: "acme" });
    const user = renderApp(<AcceptInvitation email="bilal@example.test" />);
    await user.click(accept());
    expect(await sentRequest()).toMatchObject({ body: { token } });
  });

  test("without a token it asks for the link in the email", async () => {
    window.history.replaceState(null, "", "/invitations/accept");
    const user = show();
    await user.click(accept());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Open the link in your invitation email/);
    expect(send).not.toHaveBeenCalled();
  });

  test("a refused invitation names the account in use and lets the user change it", async () => {
    answerWithProblem(404, "not_found");
    const user = show();
    await user.click(accept());
    expect(await screen.findByRole("alert")).toHaveTextContent(/expired.*bilal@example\.test/);

    send.mockResolvedValue(Response.json({ result: "complete" }));
    await user.click(screen.getByRole("button", { name: "Use another account" }));
    await vi.waitFor(() =>
      expect(goTo).toHaveBeenCalledWith("/login?notice=logged_out&returnTo=%2Finvitations%2Faccept"),
    );
    expect(sessionStorage).toHaveLength(1);
  });

  test("other problems are explained as usual", async () => {
    answerWithProblem(409, "duplicate", { detail: "You are already a member of this organization." });
    const user = show();
    await user.click(accept());
    expect(await screen.findByRole("alert")).toHaveTextContent(/already a member/);
  });
});

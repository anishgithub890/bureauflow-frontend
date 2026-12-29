import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { InvitationList } from "@/features/members/invitation-list";
import { InviteMember } from "@/features/members/invite-member";
import { MemberList } from "@/features/members/member-list";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";

const refresh = vi.fn();
const router = { refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const member = (id: string, name: string, extra: object = {}) => ({
  id: `m-${id}`,
  user: { id: `u-${id}`, display_name: name },
  email: `${id}@example.test`,
  status: "ACTIVE" as const,
  roles: ["requester" as const],
  ...extra,
});
const members = [
  member("amira", "Amira"),
  member("bilal", "Bilal"),
  member("dana", "Dana", { status: "REVOKED", roles: [] }),
];
const showList = () => renderApp(<MemberList organizationId="org-1" ownUserId="u-amira" members={members} />);
const row = (name: string) => within(screen.getByText(`${name.toLowerCase()}@example.test`).closest("li")!);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("MemberList", () => {
  test("offers changes only for other people who have access", () => {
    showList();
    expect(row("Bilal").getAllByRole("button")).toHaveLength(2);
    expect(row("Amira").queryByRole("button")).toBeNull();
    expect(row("Amira").getByText(/you/i)).toBeVisible();
    expect(row("Dana").queryByRole("button")).toBeNull();
    expect(row("Dana").getByText("No access")).toBeVisible();
  });

  test("replaces roles, starting from the current ones", async () => {
    answerWith(member("bilal", "Bilal"));
    const user = showList();
    await user.click(screen.getByRole("button", { name: "Change roles of Bilal" }));
    const dialog = within(screen.getByRole("dialog", { name: "Change roles of Bilal" }));
    expect(dialog.getByRole("checkbox", { name: "Requester" })).toBeChecked();
    await user.click(dialog.getByRole("checkbox", { name: "Project manager" }));
    await user.click(dialog.getByRole("button", { name: "Save roles" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await sentRequest()).toMatchObject({
      call: "PUT /members/m-bilal/roles",
      organization: "org-1",
      body: { roles: ["requester", "project_manager"] },
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("explains a combination that is not allowed and sends nothing", async () => {
    const user = showList();
    await user.click(screen.getByRole("button", { name: "Change roles of Bilal" }));
    await user.click(screen.getByRole("checkbox", { name: "Auditor" }));
    await user.click(screen.getByRole("button", { name: "Save roles" }));
    expect(await screen.findByText(/cannot be combined/)).toBeVisible();
    expect(screen.getByRole("group", { name: "Roles" })).toHaveAccessibleDescription(/cannot be combined/);
    expect(send).not.toHaveBeenCalled();
  });

  test("removes access only after confirmation", async () => {
    answerWith(member("bilal", "Bilal"));
    const user = showList();
    const remove = screen.getByRole("button", { name: "Remove access of Bilal" });
    await user.click(remove);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(send).not.toHaveBeenCalled();

    await user.click(remove);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove access" }));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(await sentRequest()).toMatchObject({ call: "POST /members/m-bilal/revoke", organization: "org-1" });
  });

  test("keeps the dialog open and shows why a change failed", async () => {
    answerWithProblem(409, "invalid_state", { detail: "This member no longer has access." });
    const user = showList();
    await user.click(screen.getByRole("button", { name: "Remove access of Bilal" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove access" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This member no longer has access. (Reference: trace-1)",
    );
    expect(refresh).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled()); // the list was out of date
  });
});

describe("InviteMember", () => {
  test("sends an invitation and says where it went", async () => {
    answerWith({ id: "i", email: "new@example.test", roles: ["receiver"], expires_at: "2027-01-05T10:00:00Z" }, 201);
    const user = renderApp(<InviteMember organizationId="org-1" />);
    await user.click(screen.getByRole("button", { name: "Invite person" }));
    await user.type(screen.getByLabelText("Email"), " new@example.test ");
    await user.click(screen.getByRole("checkbox", { name: "Receiver" }));
    await user.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/new@example\.test.*5 January 2027/);
    expect(await sentRequest()).toMatchObject({
      call: "POST /invitations",
      organization: "org-1",
      body: { email: "new@example.test", roles: ["receiver"] },
    });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("asks for an email address and a role", async () => {
    const user = renderApp(<InviteMember organizationId="org-1" />);
    await user.click(screen.getByRole("button", { name: "Invite person" }));
    await user.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByText("Enter a complete email address.")).toBeVisible();
    expect(screen.getByText("Choose at least one role.")).toBeVisible();
  });

  test("shows which input the API refused", async () => {
    answerWithProblem(422, "validation_failed", { errors: [{ field: "email", message: "is not valid" }] });
    const user = renderApp(<InviteMember organizationId="org-1" />);
    await user.click(screen.getByRole("button", { name: "Invite person" }));
    await user.type(screen.getByLabelText("Email"), "new@example.test");
    await user.click(screen.getByRole("checkbox", { name: "Receiver" }));
    await user.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email is not valid");
  });
});

describe("InvitationList", () => {
  const invitation = (id: string, isExpired: boolean) => ({
    id,
    email: `${id}@example.test`,
    roles: ["receiver" as const],
    invited_by: { id: "u-amira", display_name: "Amira" },
    created_at: "2026-12-29T10:00:00Z",
    expires_at: "2027-01-05T10:00:00Z",
    isExpired,
  });
  const show = () =>
    renderApp(
      <InvitationList organizationId="org-1" invitations={[invitation("new", false), invitation("old", true)]} />,
    );

  test("tells who was invited, by whom and until when", () => {
    show();
    expect(row("New").getByText("Receiver")).toBeVisible();
    expect(row("New").getByText("Invited by Amira. The link works until 5 January 2027.")).toBeVisible();
    expect(row("Old").getByText("Invited by Amira. The link expired on 5 January 2027.")).toBeVisible();
  });

  test("withdraws an invitation after confirmation", async () => {
    answerWith(invitation("new", false));
    const user = show();
    await user.click(screen.getByRole("button", { name: "Withdraw invitation of new@example.test" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Withdraw invitation" }));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(await sentRequest()).toMatchObject({ call: "POST /invitations/new/revoke", organization: "org-1" });
  });
});

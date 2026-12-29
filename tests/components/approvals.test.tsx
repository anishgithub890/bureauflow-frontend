import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApprovalHistory } from "@/features/approvals/approval-history";
import { DecisionPanel } from "@/features/approvals/decision-panel";
import { EditApprovalRule } from "@/features/approvals/edit-approval-rule";
import type { Schema } from "@/lib/api-types";
import { answerWith, renderApp, send } from "../support/api-calls";
import { confirm, press, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const chen = { id: "u-chen", display_name: "Chen" };
const task: Schema<"ApprovalTask"> = {
  id: "t-1",
  subject_type: "REQUISITION",
  subject_id: "r-1",
  step_name: "Finance",
  state: "PENDING",
  candidates: [chen],
  created_at: "2027-01-05T08:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("DecisionPanel", () => {
  test("shows nothing to people who cannot decide now", () => {
    renderApp(<DecisionPanel organizationId="org-1" ownUserId="u-other" tasks={[task]} />);
    renderApp(<DecisionPanel organizationId="org-1" ownUserId="u-chen" tasks={[{ ...task, state: "APPROVED" }]} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("approves, with an optional comment", async () => {
    answerWith({});
    const user = renderApp(<DecisionPanel organizationId="org-1" ownUserId="u-chen" tasks={[task]} />);
    await press(user, "Approve");
    await confirm(user, "Approve");
    expect(await savedRequest()).toMatchObject({ call: "POST /approval-tasks/t-1/approve", isOnce: true, body: {} });
  });

  test("rejects with a reason", async () => {
    answerWith({});
    const user = renderApp(<DecisionPanel organizationId="org-1" ownUserId="u-chen" tasks={[task]} />);
    await press(user, "Reject");
    await user.type(screen.getByLabelText("Reason"), "Too expensive");
    await confirm(user, "Reject");
    expect(await savedRequest()).toMatchObject({
      call: "POST /approval-tasks/t-1/reject",
      isOnce: true,
      body: { reason: "Too expensive" },
    });
  });
});

test("the history says who decided, why, and who can decide next", () => {
  const decided = {
    ...task,
    id: "t-0",
    step_name: "Project manager",
    state: "APPROVED" as const,
    decided_by: { id: "u-b", display_name: "Bilal" },
    decided_at: "2027-01-05T09:00:00Z",
    reason: "Fine",
  };
  renderApp(<ApprovalHistory tasks={[decided, task]} />);
  const [first, second] = screen.getAllByRole("listitem");
  expect(first).toHaveTextContent(/Project manager.*Approved.*Bilal.*Fine/);
  expect(second).toHaveTextContent(/Finance.*Waiting.*Can be decided by Chen/);
});

test("an approval rule can get, order and lose steps", async () => {
  answerWith({}, 201);
  const workflow: Schema<"Workflow"> = {
    id: "w-1",
    subject_type: "REQUISITION",
    version: 1,
    steps: [{ name: "Project", role: "project_manager" }],
  };
  const user = renderApp(<EditApprovalRule organizationId="org-1" workflow={workflow} />);
  await press(user, "Change approval of requisitions");
  expect(screen.queryByRole("button", { name: "Remove step 1" })).toBeNull();
  await press(user, "Add step");
  const second = within(screen.getByRole("group", { name: "Step 2" }));
  await user.type(second.getByLabelText("Name"), "Finance");
  await user.selectOptions(second.getByLabelText("Decided by"), "Finance approver");
  await press(user, "Add step");
  await press(user, "Remove step 3");
  await press(user, "Move step 2 up");
  await confirm(user, "Save rule");
  expect(await savedRequest()).toMatchObject({
    call: "POST /workflows/w-1/versions",
    body: {
      steps: [
        { name: "Finance", role: "finance_approver" },
        { name: "Project", role: "project_manager" },
      ],
    },
  });
});

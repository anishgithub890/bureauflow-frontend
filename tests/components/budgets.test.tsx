import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AddBudget, DecideAdjustment, ProposeAdjustment } from "@/features/budgets/budget-dialogs";
import { BudgetFigures } from "@/features/budgets/budget-figures";
import { answerWith, renderApp, send, sentRequest } from "../support/api-calls";
import { confirm, press, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

test("adds an empty budget and opens it", async () => {
  answerWith({ id: "b-1" }, 201);
  const choices = [{ value: "1", label: "One" }];
  const user = renderApp(
    <AddBudget organizationId="org-1" path="/o/a/budgets" projects={choices} categories={choices} />,
  );
  await press(user, "Add budget");
  await confirm(user, "Add budget");
  expect(await screen.findAllByText("Choose one.")).toHaveLength(2);
  await user.selectOptions(screen.getByLabelText("Project"), "One");
  await user.selectOptions(screen.getByLabelText("Cost category"), "One");
  await confirm(user, "Add budget");
  expect(await savedRequest()).toMatchObject({
    call: "POST /budgets",
    organization: "org-1",
    body: { project_id: "1", cost_category_id: "1" },
  });
  expect(router.push).toHaveBeenCalledWith("/o/a/budgets/b-1");
});

describe("changing the allocated amount", () => {
  test.each([
    ["Increase", 100050],
    ["Decrease", -100050],
  ])("proposes: %s", async (direction, expected) => {
    answerWith({}, 201);
    const user = renderApp(<ProposeAdjustment organizationId="org-1" budgetId="b-1" />);
    await press(user, "Propose change");
    await user.selectOptions(screen.getByLabelText("Change"), direction);
    await user.type(screen.getByLabelText("Amount (AED)"), "1,000.50");
    await user.type(screen.getByLabelText("Reason"), "Phase 2");
    await confirm(user, "Send for approval");
    expect(await savedRequest()).toMatchObject({
      call: "POST /budgets/b-1/adjustments",
      isOnce: true,
      body: { amount_minor: expected, reason: "Phase 2" },
    });
  });

  test("refuses an amount it cannot read", async () => {
    const user = renderApp(<ProposeAdjustment organizationId="org-1" budgetId="b-1" />);
    await press(user, "Propose change");
    await user.type(screen.getByLabelText("Amount (AED)"), "1,50");
    await user.type(screen.getByLabelText("Reason"), "x");
    await confirm(user, "Send for approval");
    expect(await screen.findByText(/Enter an amount such as/)).toBeVisible();
    expect(send).not.toHaveBeenCalled();
  });

  const adjustment = { id: "a-1", amount_minor: 500000 };

  test("approves a proposal", async () => {
    answerWith({});
    const user = renderApp(<DecideAdjustment organizationId="org-1" adjustment={adjustment} />);
    await press(user, "Approve increase of AED 5,000.00");
    await confirm(user, "Approve change");
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    expect(await sentRequest()).toMatchObject({ call: "POST /budget-adjustments/a-1/approve", isOnce: true });
  });

  test("rejects a proposal with a reason", async () => {
    answerWith({});
    const user = renderApp(<DecideAdjustment organizationId="org-1" adjustment={adjustment} />);
    await press(user, "Reject increase of AED 5,000.00");
    await user.type(screen.getByLabelText("Reason"), "Too much");
    await confirm(user, "Reject change");
    expect(await savedRequest()).toMatchObject({
      call: "POST /budget-adjustments/a-1/reject",
      isOnce: true,
      body: { reason: "Too much" },
    });
  });
});

test("shows every figure of a budget", () => {
  const figures = {
    allocated_minor: 100,
    reserved_minor: 20,
    committed_minor: 30,
    spent_minor: 40,
    available_minor: 10,
  };
  renderApp(<BudgetFigures figures={figures} />);
  expect(screen.getAllByRole("definition").map((item) => item.textContent)).toEqual([
    "AED 0.10",
    "AED 1.00",
    "AED 0.20",
    "AED 0.30",
    "AED 0.40",
  ]);
});

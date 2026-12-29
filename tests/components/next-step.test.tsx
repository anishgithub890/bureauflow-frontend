import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { NextStep, PurchaseProgress } from "@/components/purchase-progress";
import { orderNextStep, orderStage, requisitionNextStep, requisitionStage } from "@/lib/next-step";
import { renderApp } from "../support/api-calls";

test("the progress line marks the current step for everyone, not only by color", () => {
  renderApp(<PurchaseProgress stage="Quotations" />);
  const steps = screen.getAllByRole("listitem");
  expect(steps.map((step) => step.textContent)).toEqual([
    "Request (done)",
    "Approval (done)",
    "Quotations",
    "Order",
    "Delivery",
    "Invoice",
  ]);
  expect(steps[2]).toHaveAttribute("aria-current", "step");
});

test("a stopped purchase has no progress line, and a closed one is all done", () => {
  renderApp(<PurchaseProgress stage={null} />);
  expect(screen.queryByRole("list")).toBeNull();
  renderApp(<PurchaseProgress stage="Done" />);
  expect(screen.getAllByText("(done)")).toHaveLength(6);
});

test("the next step is only shown when there is one", () => {
  renderApp(<NextStep>{undefined}</NextStep>);
  expect(screen.queryByText("What to do next")).toBeNull();
  renderApp(<NextStep>Submit it.</NextStep>);
  expect(screen.getByText("Submit it.")).toBeVisible();
});

test("a request knows its stage", () => {
  expect((["DRAFT", "IN_REVIEW", "APPROVED", "ORDERED", "REJECTED"] as const).map(requisitionStage)).toEqual([
    "Request",
    "Approval",
    "Quotations",
    "Delivery",
    null,
  ]);
});

const buyer = { isOwner: false, canBuy: true, finishedQuotations: 0, hasSelection: false, hasOrder: false };

test.each([
  ["DRAFT", { ...buyer, isOwner: true }, /submit it for approval/],
  ["IN_REVIEW", buyer, /Wait/],
  ["APPROVED", { ...buyer, canBuy: false }, /Procurement/],
  ["APPROVED", buyer, /Add a quotation/],
  ["APPROVED", { ...buyer, finishedQuotations: 2 }, /select the best offer/],
  ["APPROVED", { ...buyer, finishedQuotations: 2, hasSelection: true }, /Create the order/],
  ["APPROVED", { ...buyer, finishedQuotations: 2, hasSelection: true, hasOrder: true }, /Continue with the order/],
  ["REJECTED", { ...buyer, isOwner: true }, /new request/],
  ["DRAFT", buyer, undefined],
  ["CANCELLED", buyer, undefined],
] as const)("a request that is %s says what to do (%#)", (state, situation, expected) => {
  const text = requisitionNextStep(state, situation);
  if (expected) expect(text).toMatch(expected);
  else expect(text).toBeUndefined();
});

const officer = { canManage: true, canIssue: true, canReceive: false, wasRejected: false };

test.each([
  ["DRAFT", officer, "Order", /submit it/],
  ["DRAFT", { ...officer, wasRejected: true }, "Order", /was rejected/],
  ["PENDING_APPROVAL", officer, "Order", /Wait/],
  ["APPROVED", officer, "Order", /Issue the order/],
  ["ISSUED", officer, "Delivery", /send it to the supplier/],
  ["ISSUED", { ...officer, canManage: false, canReceive: true }, "Delivery", /record what arrives/i],
  ["PARTIALLY_RECEIVED", officer, "Delivery", /End the delivery/],
  ["RECEIVED", officer, "Invoice", /close the order/],
  ["CLOSED", officer, "Done", undefined],
  ["CANCELLED", officer, null, undefined],
] as const)("an order that is %s says what to do (%#)", (state, may, stage, expected) => {
  expect(orderStage(state)).toBe(stage);
  const text = orderNextStep(state, may);
  if (expected) expect(text).toMatch(expected);
  else expect(text).toBeUndefined();
});

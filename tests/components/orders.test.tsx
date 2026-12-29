import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreateOrder, OrderActions } from "@/features/orders/order-actions";
import { PrintedOrder } from "@/features/orders/printed-order";
import type { Schema } from "@/lib/api-types";
import { answerWith, renderApp, send } from "../support/api-calls";
import { confirm, press, retype, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const order = {
  id: "o-1",
  state: "DRAFT",
  version: 2,
  delivery_date: "2027-02-01",
  delivery_address: "Marina",
  notes: "",
  requisition_number: "PR-2027-000001",
  net_minor: 100,
  tax_minor: 5,
  gross_minor: 105,
  lines: [],
} as unknown as Schema<"PurchaseOrder">;
const everything = { canManage: true, canIssue: true };
const show = (state: Schema<"PurchaseOrderState">, may = everything) =>
  renderApp(<OrderActions organizationId="org-1" order={{ ...order, state }} {...may} />);
const buttons = () => screen.queryAllByRole("button").map((button) => button.textContent);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

test("creates an order from the selected quotation and opens it", async () => {
  answerWith({ id: "o-1" }, 201);
  const user = renderApp(<CreateOrder organizationId="org-1" quotationId="q-1" path="/o/a/purchase-orders" />);
  await press(user, "Create order");
  await confirm(user, "Create order");
  expect(await savedRequest()).toMatchObject({
    call: "POST /purchase-orders",
    isOnce: true,
    body: { quotation_id: "q-1" },
  });
  expect(router.push).toHaveBeenCalledWith("/o/a/purchase-orders/o-1");
});

describe("OrderActions", () => {
  test.each([
    ["DRAFT", ["Cancel order", "Edit", "Submit for approval"]],
    ["PENDING_APPROVAL", ["Cancel order"]],
    ["APPROVED", ["Cancel order", "Issue order"]],
    ["ISSUED", ["Cancel order"]],
    ["PARTIALLY_RECEIVED", ["End delivery"]],
    ["RECEIVED", ["Close order"]],
    ["CLOSED", []],
    ["CANCELLED", []],
  ] as const)("offers what fits an order that is %s", (state, expected) => {
    show(state);
    expect(buttons()).toEqual(expected);
  });

  test("offers nothing without permission, and no cancelling of issued orders without po.issue", () => {
    show("APPROVED", { canManage: false, canIssue: false });
    show("ISSUED", { canManage: true, canIssue: false });
    expect(buttons()).toEqual([]);
  });

  test("edits the delivery of a draft", async () => {
    answerWith({});
    const user = show("DRAFT");
    await press(user, "Edit");
    await retype(user, "Delivery address (optional)", "South gate");
    await confirm(user, "Save order");
    expect(await savedRequest()).toMatchObject({
      call: "PATCH /purchase-orders/o-1",
      body: { version: 2, delivery_date: "2027-02-01", delivery_address: "South gate", notes: "" },
    });
  });

  test.each([
    ["DRAFT", "Submit for approval", "submit-for-approval", { version: 2 }],
    ["APPROVED", "Issue order", "issue", undefined],
    ["RECEIVED", "Close order", "close", undefined],
  ] as const)("%s: %s", async (state, action, path, body) => {
    answerWith({});
    const user = show(state);
    await press(user, action);
    await confirm(user, action);
    expect(await savedRequest()).toMatchObject({ call: `POST /purchase-orders/o-1/${path}`, isOnce: true, body });
  });

  test.each([
    ["ISSUED", "Cancel order", "cancel", /raise a new request/],
    ["APPROVED", "Cancel order", "cancel", /can be ordered again/],
    ["PARTIALLY_RECEIVED", "End delivery", "short-close", /not come any more/],
  ] as const)("%s: %s explains what happens and needs a reason", async (state, action, path, explanation) => {
    answerWith({});
    const user = show(state);
    await press(user, action);
    expect(screen.getByText(explanation)).toBeVisible();
    await user.type(screen.getByLabelText("Reason"), "Changed");
    await confirm(user, action);
    expect(await savedRequest()).toMatchObject({
      call: `POST /purchase-orders/o-1/${path}`,
      isOnce: true,
      body: { reason: "Changed" },
    });
  });
});

test("an issued order is printed from the details of that day", () => {
  const issued = {
    ...order,
    state: "ISSUED",
    number: "PO-2027-000001",
    issued_at: "2027-01-10T08:00:00Z",
    issued_by: { id: "u", display_name: "Bilal" },
    issued_details: {
      buyer: { name: "Acme LLC", address: "Dubai", tax_number: "TRN 1" },
      supplier: {
        code: "S",
        name: "Gulf Cables",
        contact_name: "Omar",
        email: "",
        phone: "",
        address: "",
        tax_number: "",
        payment_terms: "30 days",
      },
    },
  } as Schema<"PurchaseOrder">;
  renderApp(<PrintedOrder order={issued} details={issued.issued_details!} />);
  expect(screen.getByRole("heading", { name: "Purchase order PO-2027-000001" })).toBeVisible();
  for (const text of ["Acme LLC", "Gulf Cables", "30 days", "10 January 2027"]) {
    expect(screen.getByText(text)).toBeVisible();
  }
});

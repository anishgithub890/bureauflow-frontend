import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { InvoiceActions } from "@/features/invoices/invoice-actions";
import { InvoiceForm } from "@/features/invoices/invoice-form";
import { MatchResult } from "@/features/invoices/match-result";
import { invoiceNextStep, type InvoiceSituation } from "@/features/invoices/next-step";
import { PaymentList } from "@/features/payments/payment-list";
import { RecordPayment } from "@/features/payments/record-payment";
import type { Schema } from "@/lib/api-types";
import { today } from "@/lib/dates";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";
import { confirm, press, retype, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const order = {
  id: "o-1",
  lines: [
    {
      id: "l-1",
      description: "Cable",
      unit: "m",
      unit_price_minor: 4800,
      tax_rate_bps: 500,
      accepted_quantity: "80.000",
      invoiced_quantity: "30.000",
    },
    {
      id: "l-2",
      description: "Lamp",
      unit: "pcs",
      unit_price_minor: 100,
      tax_rate_bps: 0,
      accepted_quantity: "0.000",
      invoiced_quantity: "0.000",
    },
  ],
} as unknown as Schema<"PurchaseOrder">;

const invoice = {
  id: "i-1",
  purchase_order_id: "o-1",
  supplier_number: "INV-9",
  invoice_date: "2026-01-10",
  due_date: "2026-02-10",
  state: "MATCHED",
  version: 4,
  gross_minor: 252000,
  paid_minor: 52000,
  stated_net_minor: 240000,
  stated_tax_minor: 12000,
  stated_gross_minor: 252000,
  entered_by: { id: "u-1", display_name: "Amira" },
  lines: [
    {
      id: "il-1",
      purchase_order_line_id: "l-1",
      description: "Cable",
      quantity: "50.000",
      unit: "m",
      unit_price_minor: 4800,
      tax_rate_bps: 500,
    },
  ],
} as unknown as Schema<"Invoice">;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

const callsSent = () => send.mock.calls.map(([request]) => `${request.method} ${new URL(request.url).pathname}`);

describe("InvoiceForm", () => {
  const show = (existing?: Schema<"Invoice">) =>
    renderApp(<InvoiceForm organizationId="org-1" path="/o/a/invoices" order={order} invoice={existing} />);

  test("suggests what was delivered but not invoiced, then checks the invoice at once", async () => {
    answerWith({ id: "i-1" }, 201);
    const user = show();
    const cable = within(screen.getByRole("group", { name: "Cable" }));
    expect(cable.getByLabelText("Quantity")).toHaveValue("50");
    expect(cable.getByLabelText("Unit price (AED)")).toHaveValue("48.00");
    await user.type(screen.getByLabelText("Supplier's invoice number"), "INV-9");
    await user.type(screen.getByLabelText("Invoice date"), "2026-01-10");
    await user.type(screen.getByLabelText("Net (AED)"), "2,400");
    await user.type(screen.getByLabelText("VAT (AED)"), "120");
    await user.type(screen.getByLabelText("Total (AED)"), "2,525");
    expect(await screen.findByText(/The lines add up to AED 2,520.00/)).toBeVisible();
    await retype(user, "Total (AED)", "2,520");
    expect(screen.queryByText(/The lines add up to/)).toBeNull();
    await press(user, "Save and check");
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/o/a/invoices/i-1"));
    expect(callsSent()).toEqual(["POST /api/bff/invoices", "POST /api/bff/invoices/i-1/match"]);
    expect(await send.mock.calls[0]![0].clone().json()).toEqual({
      purchase_order_id: "o-1",
      supplier_number: "INV-9",
      invoice_date: "2026-01-10",
      stated_net_minor: 240000,
      stated_tax_minor: 12000,
      stated_gross_minor: 252000,
      lines: [{ purchase_order_line_id: "l-1", quantity: "50", unit: "m", unit_price_minor: 4800, tax_rate_bps: 500 }],
    });
  });

  test("corrects an invoice and removes the due date", async () => {
    answerWith({ id: "i-1" });
    const user = show(invoice);
    expect(screen.getByLabelText("Net (AED)")).toHaveValue("2400.00");
    await user.clear(screen.getByLabelText("Due date (optional)"));
    await press(user, "Save and check");
    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(callsSent()[0]).toBe("PATCH /api/bff/invoices/i-1");
    expect(await send.mock.calls[0]![0].clone().json()).toMatchObject({ version: 4, due_date: null });
  });

  test("an invoice needs at least one line", async () => {
    const user = show();
    await user.clear(within(screen.getByRole("group", { name: "Cable" })).getByLabelText("Quantity"));
    await press(user, "Save and check");
    expect(await screen.findByText("Enter the quantity of at least one item.")).toBeVisible();
  });
});

const everything = { canEnter: true, canAuthorize: true, isEnteredByUser: false };
const buttons = () => screen.queryAllByRole("button").map((button) => button.textContent);

describe("InvoiceActions", () => {
  const show = (state: Schema<"InvoiceState">, may = everything, paid = 0) =>
    renderApp(
      <InvoiceActions
        organizationId="org-1"
        invoice={{ ...invoice, state, paid_minor: paid }}
        editHref="/edit"
        {...may}
      />,
    );

  test.each([
    ["DRAFT", ["Void", "Check invoice"]],
    ["MATCH_PENDING", ["Void", "Check invoice", "Authorize"]],
    ["MATCHED", ["Void", "Authorize"]],
    ["EXCEPTION", ["Void", "Check again"]],
    ["AUTHORIZED", ["Reverse"]],
    ["PARTIALLY_PAID", []],
    ["PAID", []],
    ["VOIDED", []],
  ] as const)("offers what fits an invoice that is %s", (state, expected) => {
    show(state);
    expect(buttons()).toEqual(expected);
  });

  test("the person who entered it may correct it, but not authorize it", () => {
    show("MATCHED", { ...everything, isEnteredByUser: true });
    expect(buttons()).toEqual(["Void"]);
    expect(screen.getByRole("link", { name: "Correct" })).toBeVisible();
  });

  test("checks the invoice with one click and shows a refusal", async () => {
    answerWithProblem(409, "invalid_state", { detail: "It was authorized." });
    const user = show("EXCEPTION");
    await press(user, "Check again");
    expect(await screen.findByRole("alert")).toHaveTextContent("It was authorized.");
    expect(await sentRequest()).toMatchObject({ call: "POST /invoices/i-1/match" });
  });

  test("authorizes", async () => {
    answerWith({});
    const user = show("MATCHED");
    await press(user, "Authorize");
    await confirm(user, "Authorize");
    expect(await savedRequest()).toMatchObject({ call: "POST /invoices/i-1/authorize", isOnce: true });
  });

  test.each([
    ["MATCHED", "Void", "void"],
    ["AUTHORIZED", "Reverse", "reverse"],
  ] as const)("%s: %s needs a reason", async (state, action, path) => {
    answerWith({});
    const user = show(state);
    await press(user, action);
    await user.type(screen.getByLabelText("Reason"), "Wrong invoice");
    await confirm(user, `${action} invoice`);
    expect(await savedRequest()).toMatchObject({
      call: `POST /invoices/i-1/${path}`,
      isOnce: true,
      body: { reason: "Wrong invoice" },
    });
  });
});

describe("MatchResult", () => {
  const match = {
    result: "EXCEPTION",
    run_by: { id: "u", display_name: "Amira" },
    run_at: "2026-01-11T08:00:00Z",
    mismatches: [
      {
        code: "quantity_exceeds_receipt",
        field: "lines.0.quantity",
        purchase_order_line_id: "l-1",
        expected: "30.000",
        actual: "50.000",
        excess_quantity: "20.000",
        excess_net_minor: 96000,
      },
      {
        code: "price_mismatch",
        field: "lines.0.unit_price_minor",
        purchase_order_line_id: "l-1",
        expected: "4800",
        actual: "5000",
      },
      {
        code: "tax_mismatch",
        field: "lines.0.tax_rate_bps",
        purchase_order_line_id: "l-1",
        expected: "500",
        actual: "0",
      },
      { code: "unit_mismatch", field: "lines.0.unit", purchase_order_line_id: "l-1", expected: "m", actual: "roll" },
      { code: "total_mismatch", field: "stated_gross_minor", expected: "252000", actual: "252500" },
    ],
  } as Schema<"InvoiceMatch">;

  test("says in plain words what is different", () => {
    renderApp(<MatchResult invoice={{ ...invoice, state: "EXCEPTION", match }} />);
    const rows = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(rows).toEqual([
      "Cable: more is invoiced than was delivered. Delivered and not invoiced: 30 m. On the invoice: 50 m. That is 20 m too much, AED 960.00 before VAT.",
      "Cable: the price is different. On the order: AED 48.00. On the invoice: AED 50.00.",
      "Cable: the VAT rate is different. On the order: 5%. On the invoice: 0%.",
      "Cable: the unit is different. On the order: m. On the invoice: roll.",
      "The total on the invoice is not the sum of its lines. The lines add up to: AED 2,520.00. On the invoice: AED 2,525.00.",
    ]);
  });

  test("an old result is marked as outdated, and a good one is short", () => {
    renderApp(<MatchResult invoice={{ ...invoice, state: "MATCH_PENDING", match }} />);
    expect(screen.getByText(/This result is out of date/)).toBeVisible();
    renderApp(<MatchResult invoice={{ ...invoice, match: { ...match, result: "MATCHED", mismatches: [] } }} />);
    expect(screen.getByText(/The invoice matches the order and the deliveries/)).toBeVisible();
  });
});

const nobody: InvoiceSituation = {
  canEnter: false,
  canAuthorize: false,
  canPay: false,
  isEnteredByUser: false,
  isAuthorizedByUser: false,
};

test.each([
  ["DRAFT", { canEnter: true }, /Check the invoice/],
  ["EXCEPTION", { canEnter: true, isEnteredByUser: true }, /Correct the invoice/],
  ["EXCEPTION", { canEnter: true }, /Only the person who entered it/],
  ["MATCHED", { canAuthorize: true }, /Authorize it/],
  ["MATCHED", { canAuthorize: true, isEnteredByUser: true }, /Someone else must authorize/],
  ["AUTHORIZED", { canPay: true }, /Pay it at your bank/],
  ["AUTHORIZED", { canPay: true, isAuthorizedByUser: true }, /Someone else must record/],
  ["PAID", { canPay: true }, undefined],
  ["MATCHED", {}, undefined],
] as const)("an invoice that is %s says what to do (%#)", (state, may, expected) => {
  const text = invoiceNextStep(state, { ...nobody, ...may });
  if (expected) expect(text).toMatch(expected);
  else expect(text).toBeUndefined();
});

test("records a payment and suggests what is still owed", async () => {
  answerWith({}, 201);
  const user = renderApp(<RecordPayment organizationId="org-1" invoice={invoice} />);
  await press(user, "Record payment");
  expect(screen.getByLabelText("Amount (AED)")).toHaveValue("2000.00");
  expect(screen.getByLabelText("Paid on")).toHaveValue(today());
  await user.type(screen.getByLabelText("Bank reference"), "TT-1");
  await confirm(user, "Record payment");
  expect(await savedRequest()).toMatchObject({
    call: "POST /invoices/i-1/payments",
    isOnce: true,
    body: { amount_minor: 200000, paid_on: today(), reference: "TT-1" },
  });
});

test("lists payments and takes one back with a reason", async () => {
  answerWith({});
  const payment = {
    id: "p-1",
    state: "RECORDED",
    amount_minor: 52000,
    paid_on: "2026-01-20",
    reference: "TT-0",
    recorded_by: { id: "u-2", display_name: "Bilal" },
  } as Schema<"Payment">;
  const reversal = { reason: "Typing mistake", reversed_by: payment.recorded_by, reversed_at: "2026-01-21T08:00:00Z" };
  const payments = [
    payment,
    { ...payment, id: "p-2", reference: "TT-X", state: "REVERSED", reversal } as Schema<"Payment">,
  ];
  const user = renderApp(<PaymentList organizationId="org-1" payments={payments} canReverse />);
  expect(screen.getByText(/Typing mistake/)).toBeVisible();
  await press(user, "Reverse payment TT-0");
  await user.type(screen.getByLabelText("Reason"), "Bounced");
  await confirm(user, "Reverse payment");
  expect(await savedRequest()).toMatchObject({ call: "POST /payments/p-1/reverse", isOnce: true });
});

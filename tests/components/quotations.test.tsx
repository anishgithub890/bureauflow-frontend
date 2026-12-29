import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { QuotationComparison } from "@/features/quotations/quotation-comparison";
import { RecordQuotation, SelectQuotation } from "@/features/quotations/quotation-actions";
import { QuotationForm } from "@/features/quotations/quotation-form";
import type { Schema } from "@/lib/api-types";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";
import { confirm, press, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const requested = [
  { id: "l-1", description: "Cable", unit: "m", quantity: "100.000" },
  { id: "l-2", description: "Switch", unit: "pcs", quantity: "2.000" },
] as Schema<"RequisitionLine">[];
const suppliers = [{ value: "s-1", label: "Gulf Cables" }];

const quotation = {
  id: "q-1",
  requisition_id: "r-1",
  supplier: { id: "s-1", name: "Gulf Cables" },
  reference: "Q-77",
  state: "DRAFT",
  valid_until: "2027-03-01",
  terms: "",
  version: 5,
  net_minor: 500000,
  tax_minor: 25000,
  gross_minor: 525000,
  lines: [
    {
      id: "ql-1",
      kind: "GOODS",
      requisition_line_id: "l-1",
      description: "Copper cable",
      unit_price_minor: 4500,
      tax_rate_bps: 500,
    },
    { id: "ql-2", kind: "CHARGE", description: "Delivery", unit_price_minor: 15000, tax_rate_bps: 500 },
  ],
} as Schema<"Quotation">;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("QuotationForm", () => {
  const show = (existing?: Schema<"Quotation">) =>
    renderApp(
      <QuotationForm
        organizationId="org-1"
        requisitionId="r-1"
        path="/o/a/requisitions/r-1/quotations"
        requestedLines={requested}
        suppliers={suppliers}
        quotation={existing}
      />,
    );

  test("saves prices and a delivery charge, and leaves out lines without a price", async () => {
    answerWith({ id: "q-1" }, 201);
    const user = show();
    await user.selectOptions(screen.getByLabelText("Supplier"), "Gulf Cables");
    const cable = within(screen.getByRole("group", { name: "Line 1" }));
    expect(cable.getByText(/Cable, 100 m/)).toBeVisible();
    await user.type(cable.getByLabelText("Unit price (AED)"), "45");
    await press(user, "Add charge");
    const charge = within(screen.getByRole("group", { name: "Charge 1" }));
    await user.type(charge.getByLabelText("Description"), "Delivery");
    await user.type(charge.getByLabelText("Price (AED)"), "150");
    expect(await screen.findByText("AED 4,882.50")).toBeVisible();
    await press(user, "Save draft");
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/o/a/requisitions/r-1/quotations/q-1"));
    expect(router.refresh).not.toHaveBeenCalled(); // the page is left, so loading it again would be wasted
    expect(await sentRequest()).toMatchObject({
      call: "POST /requisitions/r-1/quotations",
      body: {
        supplier_id: "s-1",
        reference: "",
        lines: [{ requisition_line_id: "l-1", unit_price_minor: 4500, tax_rate_bps: 500 }],
        charges: [{ description: "Delivery", unit_price_minor: 15000, tax_rate_bps: 500 }],
      },
    });
  });

  test("edits a draft, removes a date and the charge", async () => {
    answerWith({ id: "q-1" });
    const user = show(quotation);
    expect(screen.getByLabelText("Supplier's description (optional)", { selector: "#line-0-description" })).toHaveValue(
      "Copper cable",
    );
    await user.clear(screen.getByLabelText("Valid until (optional)"));
    await press(user, "Remove charge 1");
    await press(user, "Save draft");
    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(await sentRequest()).toMatchObject({
      call: "PATCH /quotations/q-1",
      body: { version: 5, valid_until: null, charges: [], lines: [{ description: "Copper cable" }] },
    });
  });
});

test("records a quotation, or says what is missing", async () => {
  answerWithProblem(422, "quotation_incomplete", { detail: "Line 2 has no price." });
  const user = renderApp(<RecordQuotation organizationId="org-1" quotation={quotation} />);
  await press(user, "Finish entry");
  await confirm(user, "Finish entry");
  expect(await screen.findByRole("alert")).toHaveTextContent("Line 2 has no price.");
  expect(await sentRequest()).toMatchObject({ call: "POST /quotations/q-1/record", body: { version: 5 } });
});

test("selects a quotation with a reason", async () => {
  answerWith({});
  const user = renderApp(<SelectQuotation organizationId="org-1" quotation={quotation} />);
  await press(user, "Select offer of Gulf Cables");
  await user.type(screen.getByLabelText("Reason"), "Cheapest");
  await confirm(user, "Select offer");
  expect(await savedRequest()).toMatchObject({
    call: "POST /quotations/q-1/select",
    isOnce: true,
    body: { reason: "Cheapest" },
  });
});

test("compares prices line by line and marks the lowest total", () => {
  const other = {
    ...quotation,
    id: "q-2",
    supplier: { id: "s-2", name: "Delta" },
    reference: "",
    gross_minor: 600000,
    lines: [],
  } as Schema<"Quotation">;
  renderApp(<QuotationComparison requestedLines={requested} quotations={[quotation, other]} />);
  const table = within(screen.getByRole("table", { name: "Comparison of quotations" }));
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
    "Item",
    "Gulf Cables (Q-77)",
    "Delta",
  ]);
  const rowOf = (name: string) =>
    within(table.getByRole("cell", { name }).closest("tr")!)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  expect(rowOf("Cable, 100 m")).toEqual(["Cable, 100 m", "AED 45.00", "No price"]);
  expect(rowOf("Extra charges")).toEqual(["Extra charges", "AED 150.00", "–"]);
  expect(rowOf("Total with VAT")).toEqual(["Total with VAT", "AED 5,250.00 Lowest", "AED 6,000.00"]);
});

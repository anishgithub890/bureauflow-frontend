import { screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DeliveryActions } from "@/features/deliveries/delivery-actions";
import { DeliveryForm } from "@/features/deliveries/delivery-form";
import { OrderProgress } from "@/features/orders/order-progress";
import type { Schema } from "@/lib/api-types";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";
import { confirm, press, retype, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const line = { unit: "m", quantity: "100.000", accepted_quantity: "0.000", short_closed_quantity: "0.000" };
const order = {
  id: "o-1",
  lines: [
    { ...line, id: "l-1", description: "Cable", accepted_quantity: "60.000", invoiced_quantity: "10.000" },
    { ...line, id: "l-2", description: "Switch", accepted_quantity: "100.000", invoiced_quantity: "0.000" },
    { ...line, id: "l-3", description: "Lamp", invoiced_quantity: "0.000" },
  ],
} as unknown as Schema<"PurchaseOrder">;

const receipt = {
  id: "g-1",
  state: "DRAFT",
  version: 3,
  received_on: "2026-01-05",
  delivery_note: "DN-1",
  remarks: "",
  lines: [
    {
      id: "gl-1",
      purchase_order_line_id: "l-1",
      accepted_quantity: "30.000",
      rejected_quantity: "2.000",
      rejection_reason: "Broken",
    },
  ],
} as unknown as Schema<"Receipt">;

const showForm = (existing?: Schema<"Receipt">) =>
  renderApp(
    <DeliveryForm
      organizationId="org-1"
      orderPath="/o/a/purchase-orders/o-1"
      order={order}
      day="2026-02-01"
      receipt={existing}
    />,
  );
const group = (name: string) => within(screen.getByRole("group", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

test("starts with everything that is still expected, so a complete delivery needs no typing", async () => {
  answerWith({ id: "g-1" }, 201);
  const user = showForm();
  expect(screen.getAllByRole("group")).toHaveLength(2); // all switches are here already
  expect(group("Cable").getByLabelText("Accepted (m)")).toHaveValue("40");
  expect(group("Cable").queryByLabelText("Why was it refused?")).toBeNull();
  await press(user, "Save and check");
  await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/o/a/purchase-orders/o-1/deliveries/g-1"));
  expect(await sentRequest()).toMatchObject({
    call: "POST /purchase-orders/o-1/receipts",
    body: {
      received_on: "2026-02-01",
      lines: [
        { purchase_order_line_id: "l-1", accepted_quantity: "40", rejected_quantity: "0" },
        { purchase_order_line_id: "l-3", accepted_quantity: "100", rejected_quantity: "0" },
      ],
    },
  });
});

test("asks for a reason for refused goods, and explains too much", async () => {
  answerWith({ id: "g-1" }, 201);
  const user = showForm();
  await retype(user, "Received on", "2999-01-01");
  const cable = group("Cable");
  await user.clear(cable.getByLabelText("Accepted (m)"));
  await user.type(cable.getByLabelText("Accepted (m)"), "41");
  await user.type(cable.getByLabelText("Refused (m)"), "5");
  await press(user, "Save and check");
  expect(await screen.findByText("Only 40 m are still expected. Enter the rest as refused.")).toBeVisible();
  expect(screen.getByText("Say why it was refused.")).toBeVisible();
  expect(screen.getByText("This day is in the future.")).toBeVisible();
  expect(send).not.toHaveBeenCalled();
});

test("refuses a delivery without anything in it", async () => {
  const user = showForm();
  await user.clear(group("Cable").getByLabelText("Accepted (m)"));
  await user.clear(group("Lamp").getByLabelText("Accepted (m)"));
  await press(user, "Save and check");
  expect(await screen.findByText("Enter what arrived for at least one item.")).toBeVisible();
});

test("edits a draft", async () => {
  answerWith({ id: "g-1" });
  const user = showForm(receipt);
  expect(group("Cable").getByLabelText("Why was it refused?")).toHaveValue("Broken");
  expect(group("Lamp").getByLabelText("Accepted (m)")).toHaveValue("");
  await press(user, "Save and check");
  await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
  expect(await sentRequest()).toMatchObject({
    call: "PATCH /receipts/g-1",
    body: {
      version: 3,
      received_on: "2026-01-05",
      delivery_note: "DN-1",
      lines: [
        {
          purchase_order_line_id: "l-1",
          accepted_quantity: "30",
          rejected_quantity: "2",
          rejection_reason: "Broken",
        },
      ],
    },
  });
});

test("confirms a delivery, or says that it is too much", async () => {
  answerWithProblem(422, "over_receipt", { detail: "Only 20 are outstanding." });
  const user = renderApp(<DeliveryActions organizationId="org-1" receipt={receipt} editHref="/edit" />);
  expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/edit");
  await press(user, "Confirm delivery");
  await confirm(user, "Confirm delivery");
  expect(await screen.findByRole("alert")).toHaveTextContent("Only 20 are outstanding.");
  expect(await sentRequest()).toMatchObject({
    call: "POST /receipts/g-1/post",
    isOnce: true,
    body: { version: 3 },
  });
});

test("takes back a confirmed delivery with a reason", async () => {
  answerWith({});
  const posted = { ...receipt, state: "POSTED" } as Schema<"Receipt">;
  const user = renderApp(<DeliveryActions organizationId="org-1" receipt={posted} editHref="/edit" />);
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  await press(user, "Reverse delivery");
  await user.type(screen.getByLabelText("Reason"), "Wrong order");
  await confirm(user, "Reverse delivery");
  expect(await savedRequest()).toMatchObject({
    call: "POST /receipts/g-1/reverse",
    isOnce: true,
    body: { reason: "Wrong order" },
  });
});

test("shows per item what arrived and what was invoiced", () => {
  renderApp(<OrderProgress lines={order.lines} />);
  const row = screen.getByRole("cell", { name: "Cable" }).closest("tr")!;
  expect(
    within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent),
  ).toEqual(["Cable", "100 m", "60 m", "40 m", "10 m"]);
});

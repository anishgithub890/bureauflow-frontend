import { z } from "zod";
import type { Schema } from "@/lib/api-types";
import { optionalText, pastDate, quantity } from "@/lib/form-values";
import { formatQuantity, plainQuantity, remaining, toThousandths } from "@/lib/quantity";

const isSomething = (value: string) => toThousandths(value) > 0;

const lineInput = z
  .object({
    orderLineId: z.string(),
    unit: z.string(),
    /** What has not arrived yet */
    expected: z.string(),
    accepted: quantity({ canBeEmpty: true }),
    rejected: quantity({ canBeEmpty: true }),
    rejectionReason: optionalText(500),
  })
  .superRefine(({ accepted, rejected, rejectionReason, expected, unit }, context) => {
    if (toThousandths(accepted) > toThousandths(expected)) {
      const message = `Only ${formatQuantity(expected)} ${unit} are still expected. Enter the rest as refused.`;
      context.addIssue({ code: "custom", path: ["accepted"], message });
    }
    if (isSomething(rejected) && !rejectionReason) {
      context.addIssue({ code: "custom", path: ["rejectionReason"], message: "Say why it was refused." });
    }
  });

/** The same limits as the API contract, checked early for quick feedback. */
export const deliveryInput = z.object({
  receivedOn: pastDate,
  deliveryNote: optionalText(100),
  remarks: optionalText(2000),
  lines: z
    .array(lineInput)
    .refine(
      (lines) => lines.some(({ accepted, rejected }) => isSomething(accepted) || isSomething(rejected)),
      "Enter what arrived for at least one item.",
    ),
});

export type DeliveryFields = z.input<typeof deliveryInput>;
export type DeliveryValues = z.output<typeof deliveryInput>;

type OrderLine = Schema<"PurchaseOrderLine">;

export const outstandingOf = (line: OrderLine): string =>
  remaining(line.quantity, line.accepted_quantity, line.short_closed_quantity);

/** Lines that can still arrive, or that a draft already contains. */
export const openLines = (lines: readonly OrderLine[], receipt?: Schema<"Receipt">) =>
  lines.filter(
    (line) =>
      isSomething(outstandingOf(line)) || receipt?.lines.some(({ purchase_order_line_id: id }) => id === line.id),
  );

/** A new delivery starts with everything that is still expected: most deliveries are complete. */
export function fieldsOf(lines: readonly OrderLine[], day: string, receipt?: Schema<"Receipt">): DeliveryFields {
  const saved = new Map(receipt?.lines.map((line) => [line.purchase_order_line_id, line]));
  const typed = (value?: string) => (value && isSomething(value) ? plainQuantity(value) : "");
  return {
    receivedOn: receipt?.received_on ?? day,
    deliveryNote: receipt?.delivery_note ?? "",
    remarks: receipt?.remarks ?? "",
    lines: lines.map((line) => {
      const expected = outstandingOf(line);
      const savedLine = saved.get(line.id);
      return {
        orderLineId: line.id,
        unit: line.unit,
        expected,
        accepted: receipt ? typed(savedLine?.accepted_quantity) : expected,
        rejected: typed(savedLine?.rejected_quantity),
        rejectionReason: savedLine?.rejection_reason ?? "",
      };
    }),
  };
}

export const bodyOf = ({ receivedOn, deliveryNote, remarks, lines }: DeliveryValues): Schema<"ReceiptInput"> => ({
  received_on: receivedOn,
  delivery_note: deliveryNote,
  remarks,
  lines: lines
    .filter(({ accepted, rejected }) => isSomething(accepted) || isSomething(rejected))
    .map(({ orderLineId, accepted, rejected, rejectionReason }) => ({
      purchase_order_line_id: orderLineId,
      accepted_quantity: accepted,
      rejected_quantity: rejected,
      rejection_reason: isSomething(rejected) ? rejectionReason : undefined,
    })),
});

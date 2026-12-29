import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/features/orders/print-button";
import { PrintedOrder } from "@/features/orders/printed-order";
import { documentPath } from "@/lib/documents";
import { loadForPage, requireOrganization } from "@/server/page-access";

type Props = PageProps<"/o/[organization]/purchase-orders/[order]/print">;

/** Browsers suggest the title as the file name of a PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organization: slug, order: orderId } = await params;
  const { id } = await requireOrganization(slug);
  const { number } = await loadForPage((api) => api.loadOrder(id, orderId));
  return { title: number ?? "Purchase order" };
}

export default async function PrintOrderPage({ params }: Props) {
  const { organization: slug, order: orderId } = await params;
  const { id } = await requireOrganization(slug);
  const order = await loadForPage((api) => api.loadOrder(id, orderId));
  if (!order.issued_details) notFound(); // only issued orders have a number and fixed details
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button asChild variant="outline">
          <Link href={documentPath(slug, "PURCHASE_ORDER", orderId)}>
            <ArrowLeft aria-hidden />
            Back to the order
          </Link>
        </Button>
        <PrintButton />
      </div>
      <PrintedOrder order={order} details={order.issued_details} />
    </div>
  );
}

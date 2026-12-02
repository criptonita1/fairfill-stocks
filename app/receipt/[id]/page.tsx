import { ReceiptFallback } from "@/components/receipt-fallback";
import { ReceiptView } from "@/components/receipt-view";
import { readReceipt } from "@/lib/receipt";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t } = await searchParams;
  if (t) {
    try {
      const receipt = readReceipt(t);
      if (receipt.id !== id) {
        return <p className="text-coral">This receipt link does not match the id.</p>;
      }
      return <ReceiptView receipt={receipt} />;
    } catch {
      return <p className="text-coral">The receipt signature is invalid. It may have been changed.</p>;
    }
  }
  return <ReceiptFallback id={id} />;
}

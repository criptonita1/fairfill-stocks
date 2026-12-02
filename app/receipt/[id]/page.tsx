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
        return <p className="text-coral">O link do recibo não bate com o identificador.</p>;
      }
      return <ReceiptView receipt={receipt} />;
    } catch {
      return <p className="text-coral">Assinatura do recibo inválida. Ele pode ter sido alterado.</p>;
    }
  }
  return <ReceiptFallback id={id} />;
}

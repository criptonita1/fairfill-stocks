import { Suspense } from "react";
import { BuyDesk } from "@/components/buy-desk";
import { getAsset } from "@/lib/asset";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function BuyPage({ params }: { params: Promise<{ rwaId: string }> }) {
  const { rwaId } = await params;
  try {
    const asset = await getAsset(rwaId);
    return (
      <Suspense fallback={<p className="text-mute">Abrindo a mesa…</p>}>
        <BuyDesk asset={asset} />
      </Suspense>
    );
  } catch (error) {
    const message = error instanceof AppError ? error.message : "Não foi possível abrir a compra.";
    return <p className="text-coral">{message}</p>;
  }
}

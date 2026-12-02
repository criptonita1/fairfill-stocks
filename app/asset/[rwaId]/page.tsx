import type { Metadata } from "next";
import { AssetScreen } from "@/components/asset-view";
import { getAsset } from "@/lib/asset";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ rwaId: string }> }): Promise<Metadata> {
  const { rwaId } = await params;
  return { title: rwaId.toUpperCase() };
}

export default async function AssetPage({ params }: { params: Promise<{ rwaId: string }> }) {
  const { rwaId } = await params;
  try {
    const asset = await getAsset(rwaId);
    return <AssetScreen asset={asset} />;
  } catch (error) {
    const message = error instanceof AppError ? error.message : "Não foi possível carregar o ativo.";
    return (
      <div className="rounded-3xl border border-coral/40 bg-coral/10 p-6">
        <h1 className="font-display text-3xl">Sem dados deste ativo</h1>
        <p className="mt-2 text-mute">{message}</p>
      </div>
    );
  }
}

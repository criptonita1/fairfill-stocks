import { ImageResponse } from "next/og";
import { readReceipt } from "@/lib/receipt";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  let title = "FairFill";
  let line = "Check the premium before you buy a tokenized stock.";
  let detail = "Data by CoinGecko API";
  if (token) {
    try {
      const receipt = readReceipt(token);
      title = `${receipt.assetSymbol} ${formatPct(receipt.deviation)} vs fair`;
      line = `${receipt.versionSymbol.toUpperCase()} · ${receipt.providerLabel}`;
      detail = `Paid ${formatUsd(receipt.paidUsd)} · ref ${formatUsd(receipt.refUsd)} · guard ${receipt.verdict}`;
    } catch {
      line = "This receipt link could not be verified.";
    }
  }
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#10140f",
          color: "#e7f0e4",
          padding: 56,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#dff56a", letterSpacing: 4 }}>FAIRFILL</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, lineHeight: 1.05 }}>{title}</div>
          <div style={{ marginTop: 18, fontSize: 32, color: "#93a396" }}>{line}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26 }}>{detail}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

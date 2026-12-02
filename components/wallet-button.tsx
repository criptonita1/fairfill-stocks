"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useState } from "react";

export function WalletButton() {
  const { publicKey, connected, disconnect, wallets, connecting } = useWallet();
  const [error, setError] = useState<string | null>(null);

  async function connectPhantom() {
    setError(null);
    const phantom = wallets.find((wallet) => wallet.adapter.name === "Phantom");
    if (!phantom) {
      window.open("https://phantom.app/download", "_blank", "noopener,noreferrer");
      return;
    }
    try {
      await phantom.adapter.connect();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect Phantom.");
    }
  }

  if (connected && publicKey) {
    const label = `${publicKey.toBase58().slice(0, 4)}…${publicKey.toBase58().slice(-4)}`;
    return (
      <button
        type="button"
        onClick={() => void disconnect()}
        className="rounded-full border border-line bg-panel px-3 py-1.5 text-sm text-paper hover:border-lime"
      >
        {label}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void connectPhantom()}
        className="whitespace-nowrap rounded-full bg-lime px-3 py-1.5 text-sm font-semibold text-ink hover:bg-white"
      >
        {connecting ? "Connecting…" : "Connect Phantom"}
      </button>
      {error ? <span className="max-w-48 text-right text-xs text-coral">{error}</span> : null}
    </span>
  );
}

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

type OrderPayload = {
  status?: string;
  message?: string;
  error?: string;
  order?: {
    id?: string;
    status?: string;
    deposit_address?: string;
    amount_in?: string;
    deposit_deadline?: string;
    to_address?: string;
    amount_out?: string;
    payout_tx?: string;
    deposit_tx?: string;
    from?: string;
  };
};

export default function OrderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [data, setData] = useState<OrderPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [making, setMaking] = useState(false);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const response = await fetch(`/api/rift/order/${id}`);
        const body = (await response.json()) as OrderPayload;
        if (!response.ok) throw new Error(body.error || "Could not read the order");
        if (!stop) {
          setData(body);
          setError(null);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not read the order");
      }
    }
    void pull();
    const handle = setInterval(() => void pull(), 5000);
    return () => {
      stop = true;
      clearInterval(handle);
    };
  }, [id]);

  const address = data?.order?.deposit_address;
  useEffect(() => {
    if (!address) return;
    void QRCode.toDataURL(address, { margin: 1, width: 240, color: { dark: "#10140f", light: "#f4f7f1" } }).then(setQr);
  }, [address]);

  const status = data?.order?.status || data?.status;

  async function makeReceipt() {
    const raw = localStorage.getItem(`ff:rift:${id}`);
    if (!raw) {
      setError("This browser does not have the quote for this order. The receipt needs the snapshot saved when it was created.");
      return;
    }
    const saved = JSON.parse(raw) as { snapshotToken: string; thresholdPct: number };
    setMaking(true);
    try {
      const response = await fetch("/api/receipts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          snapshotToken: saved.snapshotToken,
          thresholdPct: saved.thresholdPct,
          riftOrderId: id,
          riftStatus: status,
          depositTx: data?.order?.deposit_tx,
          payoutTx: data?.order?.payout_tx,
          actualOutHuman: data?.order?.amount_out ? Number(data.order.amount_out) : undefined,
        }),
      });
      const body = (await response.json()) as { receipt?: { id: string }; token?: string; error?: string };
      if (!response.ok || !body.receipt || !body.token) throw new Error(body.error || "Could not save the receipt");
      const stored = JSON.parse(localStorage.getItem("ff:receipts") || "[]") as unknown[];
      stored.unshift(body.receipt);
      localStorage.setItem("ff:receipts", JSON.stringify(stored.slice(0, 20)));
      router.push(`/receipt/${body.receipt.id}?t=${encodeURIComponent(body.token)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the receipt");
    } finally {
      setMaking(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link href="/" className="text-sm text-mute">
        ← Home
      </Link>
      <p className="mt-4 text-xs uppercase tracking-[0.2em] text-lime">Rift order</p>
      <h1 className="font-display text-4xl">{status ?? "checking…"}</h1>
      <p className="mt-2 text-mute">{data?.message}</p>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <p className="mt-4 break-all text-xs text-mute">id {id}</p>

      {address ? (
        <section className="mt-6 rounded-3xl border border-line bg-panel p-4">
          <p className="text-sm text-mute">Send the exact amount to this address. The quote is indicative and has no slippage cap.</p>
          <p className="num mt-3 font-display text-3xl">{data?.order?.amount_in}</p>
          <p className="mt-2 break-all text-sm">{address}</p>
          {data?.order?.deposit_deadline ? <p className="mt-2 text-sm text-mute">Deadline {data.order.deposit_deadline}</p> : null}
          {data?.order?.to_address ? <p className="text-sm text-mute">Solana destination {data.order.to_address}</p> : null}
          {qr ? <img src={qr} alt="QR code of the deposit address" className="mt-4 w-48 rounded-xl bg-paper p-2" /> : null}
        </section>
      ) : null}

      {status === "delivered" || status === "refunded" || status === "expired" || status === "frozen" ? (
        <button
          type="button"
          disabled={making}
          onClick={() => void makeReceipt()}
          className="mt-6 rounded-full bg-lime px-4 py-2 font-semibold text-ink disabled:opacity-50"
        >
          {making ? "Building…" : "Build receipt"}
        </button>
      ) : (
        <p className="mt-6 text-sm text-mute">Refreshing every 5 seconds. This page does not create an order.</p>
      )}
      <p className="mt-6 text-xs text-mute">
        <a className="underline" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
      </p>
    </div>
  );
}

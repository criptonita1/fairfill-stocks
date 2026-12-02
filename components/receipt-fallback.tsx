"use client";

import { useEffect, useState } from "react";
import { ReceiptView } from "./receipt-view";
import type { Receipt } from "@/lib/types";

export function ReceiptFallback({ id }: { id: string }) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("ff:receipts") || "[]") as Receipt[];
    const found = stored.find((item) => item.id === id) ?? null;
    setReceipt(found);
    setMissing(!found);
  }, [id]);

  if (missing) {
    return (
      <p className="text-mute">
        This browser does not have receipt {id}. Open the signed link, or build the receipt again after execution.
      </p>
    );
  }
  if (!receipt) return <p className="text-mute">Loading receipt…</p>;
  return <ReceiptView receipt={receipt} />;
}

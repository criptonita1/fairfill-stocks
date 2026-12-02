"use client";

import Link from "next/link";
import { usePrefs } from "./providers";
import { WalletButton } from "./wallet-button";
import type { Currency } from "@/lib/types";

const CURRENCIES: Currency[] = ["USD", "BRL", "MXN"];

export function Header() {
  const { currency, setCurrency } = usePrefs();
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#10140f]/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime text-lg font-black text-ink">F</span>
          <span className="font-display text-xl leading-none">FairFill</span>
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <Link href="/methodology" className="text-sm text-mute hover:text-paper">
            Method
          </Link>
          <div className="flex rounded-full border border-line p-0.5 text-xs">
            {CURRENCIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCurrency(item)}
                className={`rounded-full px-2 py-1 ${currency === item ? "bg-lime text-ink" : "text-mute"}`}
              >
                {item === "USD" ? "US$" : item === "BRL" ? "R$" : "MX$"}
              </button>
            ))}
          </div>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}

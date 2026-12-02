"use client";

import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Adapter } from "@solana/wallet-adapter-base";
import { clampThreshold } from "@/lib/format";
import type { Currency } from "@/lib/types";

type Prefs = {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  threshold: number;
  setThreshold: (value: number) => void;
  hydrated: boolean;
};

const PrefsContext = createContext<Prefs | null>(null);

export function usePrefs(): Prefs {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("Prefs ausentes");
  return value;
}

const ENDPOINT = "https://api.mainnet-beta.solana.com";

export function Providers({ children }: { children: React.ReactNode }) {
  const [wallets, setWallets] = useState<Adapter[]>([]);
  const [currency, setCurrencyState] = useState<Currency>("USD");
  const [threshold, setThresholdState] = useState(1);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setWallets([new PhantomWalletAdapter()]);
    const storedCurrency = localStorage.getItem("ff:currency");
    if (storedCurrency === "USD" || storedCurrency === "BRL" || storedCurrency === "MXN") {
      setCurrencyState(storedCurrency);
    }
    const storedThreshold = localStorage.getItem("ff:threshold");
    if (storedThreshold != null && Number.isFinite(Number(storedThreshold))) {
      setThresholdState(clampThreshold(Number(storedThreshold)));
    }
    setHydrated(true);
  }, []);

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next);
    localStorage.setItem("ff:currency", next);
  }, []);

  const setThreshold = useCallback((next: number) => {
    const clamped = clampThreshold(next);
    setThresholdState(clamped);
    localStorage.setItem("ff:threshold", String(clamped));
  }, []);

  const prefs = useMemo(
    () => ({ currency, setCurrency, threshold, setThreshold, hydrated }),
    [currency, setCurrency, threshold, setThreshold, hydrated],
  );

  return (
    <PrefsContext.Provider value={prefs}>
      <ConnectionProvider endpoint={ENDPOINT}>
        <WalletProvider wallets={wallets} autoConnect>
          {children}
        </WalletProvider>
      </ConnectionProvider>
    </PrefsContext.Provider>
  );
}

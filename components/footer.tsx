import Link from "next/link";

export function Footer({ geckoTerminal = false }: { geckoTerminal?: boolean }) {
  return (
    <footer className="mt-16 border-t border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-mute sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p>
            <a className="text-paper underline decoration-lime/60 underline-offset-4" href="https://www.coingecko.com/en/api">
              Data by CoinGecko API
            </a>
            {geckoTerminal ? <span> · Powered by GeckoTerminal</span> : null}
          </p>
          <p>Price information, not a recommendation to buy.</p>
        </div>
        <p className="max-w-md sm:text-right">
          João Kury works in Business Development at{" "}
          <a className="text-paper underline decoration-white/30" href="https://rift.trade">
            Rift
          </a>
          . Rift is just another route, under the same guard.{" "}
          <Link href="/methodology" className="text-paper underline decoration-white/30">
            Disclosure
          </Link>
        </p>
      </div>
    </footer>
  );
}

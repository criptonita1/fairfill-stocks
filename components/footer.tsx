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
          <p>Informação de preço, não é recomendação de investimento.</p>
        </div>
        <p className="max-w-md sm:text-right">
          João Kury trabalha em Business Development na{" "}
          <a className="text-paper underline decoration-white/30" href="https://rift.trade">
            Rift
          </a>
          . A Rift entra como mais uma rota, com o mesmo guard.{" "}
          <Link href="/methodology" className="text-paper underline decoration-white/30">
            Divulgação
          </Link>
        </p>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Como calculamos" };

export default function MethodologyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 text-[15px] leading-relaxed">
      <p className="text-xs uppercase tracking-[0.2em] text-lime">Metodologia e divulgação</p>
      <h1 className="font-display text-4xl sm:text-5xl">Como o preço justo é calculado</h1>
      <p>
        O FairFill compara o que você paga para receber um token de ação na Solana com o preço da ação de referência. Informação de preço, não é recomendação de investimento. Emissores como xStocks/Backed e Ondo têm restrições geográficas e de elegibilidade. Este app não afirma que você pode comprar.
      </p>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">Fórmulas</h2>
        <p>Ações equivalentes: quantidade bruta recebida ÷ 10^decimais × multiplicador do mint. No Token-2022 o saldo bruto não muda; o saldo escalado é o que equivale a ações. Por isso o preço justo de 1 token bruto é a referência vezes o multiplicador.</p>
        <p>O multiplicador efetivo vem da extensão scaledUiAmountConfig. Se o relógio já passou do timestamp novo, vale o multiplicador novo. A API pública da xStocks serve de conferência e de fallback.</p>
        <p>Custo em dólar: valor de entrada × preço CoinGecko do ativo pago. Preço efetivo por ação: custo ÷ ações equivalentes. Desvio: efetivo ÷ referência − 1. O câmbio para real ou peso cancela no desvio percentual e só muda a exibição.</p>
        <p>Na tela da versão, o prêmio do pool é o preço do pool de maior liquidez ÷ (referência × multiplicador) − 1. Sem o multiplicador, um dividendo vira “prêmio” falso — no KOx a conta sem multiplicador mostrava cerca de +2%, e com o multiplicador o pool fica em linha com a ação.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">De onde vem a referência</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Último negócio do gráfico público do Yahoo, se tiver no máximo 10 minutos no pregão ou no horário estendido. Fonte não oficial.</li>
          <li>Oracle do perp HIP-3 da Hyperliquid (xyz:TICKER), rotulado como proxy, quando o Yahoo está velho ou o mercado está fechado.</li>
          <li>Pyth Hermes só se existir PYTH_API_KEY. Desligado por padrão.</li>
          <li>Consenso tokenizado da CoinGecko, por último. Isso é a média dos tokens, não o preço da ação. Sozinho, o guard no máximo avisa — nunca dá OK.</li>
        </ol>
        <p>Se as fontes divergem mais de 1,5%, o guard avisa referência incerta. A fase do mercado usa o calendário NYSE 2026 em America/New_York, cruzado com o período do Yahoo e, para xStocks, com a API do emissor. Fora do pregão o veredito é no mínimo um aviso: prêmio não é necessariamente erro.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">O guard</h2>
        <p>O botão na tela só reflete a conta. Quem decide é o servidor, de novo, antes de devolver a transação do Jupiter ou de criar a ordem na Rift. Bloqueio não tem um ignorar escondido. Dá para subir o limite (0,1% a 5%) e esse número vai para o recibo.</p>
        <p>Bloqueia desvio acima do limite, pool com liquidez somada dos cinco maiores abaixo de US$ 20 mil ou ordem maior que 2% da liquidez, multiplicador que muda em 15 minutos, mint pausado, negociação suspensa ou conta padrão congelada, e cotação expirada. Avisa pool abaixo de US$ 100 mil, volume 24h abaixo de US$ 10 mil, horário estendido ou fechado, e referência incerta. Fora do horário, o próprio motivo de horário só bloqueia se o desvio passar do limite mais 1 ponto percentual.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">De onde vem o dinheiro</h2>
        <p>A comparação não é “Rift contra Jupiter”. São dois pontos de partida. “Já na Solana (USDC) via Jupiter” é o swap local, para quem já tem o dinheiro na Solana. “Vindo da Base, da Ethereum ou do Bitcoin via Rift (cross-chain)” é o mesmo token quando o dinheiro ainda está em outra rede. Numa cotação saudável, a diferença entre as duas é sobretudo o custo de trazer os fundos. A Rift pode usar o Jupiter na perna Solana; não são agregadores rivais do mesmo saldo.</p>
        <p>
          A página pública{" "}
          <a className="underline" href="https://www.rift.trade/docs">
            What is Rift
          </a>{" "}
          lista a Solana entre as redes e, entre os venues, Jupiter, Orca, Raydium, Meteora, Pump, OKX e Titan, além de pontes como CCTP, Mayan, Li.fi, Relay, Across e Layerswap. A{" "}
          <a className="underline" href="https://www.rift.trade/docs/api/get-a-quote">
            referência de cotação
          </a>{" "}
          não afirma que toda perna Solana passa pelo Jupiter. O que vale para uma ordem é o campo <span className="font-mono text-sm">route</span>, e cada perna traz o <span className="font-mono text-sm">venue</span> usado. Esta tela mostra esses nomes. Em cotações ao vivo que vimos, a perna Solana veio marcada como <span className="font-mono text-sm">jupiter</span> depois de uma ponte (por exemplo <span className="font-mono text-sm">cctp_fast</span>).
        </p>
        <p>Jupiter Swap API v2 monta só a perna local. A taxa de plataforma já entra no que você recebe. Não há conta de referência nem taxa de integrador. A cotação da Rift é indicativa e não tem slippage máximo, então o guard roda antes de criar a ordem. A própria Rift informa cerca de 1,1% de reembolsos e não há, aqui, auditoria de terceiros para citar. Sem promessa de execução.</p>
        <p>Quando a quantidade da Rift fica abaixo da metade do que o Jupiter local entrega para o mesmo valor — o caso medido da TSLAon, cerca de 0,064 token contra cerca de 0,236 — a carta deixa de ser uma rota normal. Ela aparece como “Cotação anômala, bloqueada”, com o motivo, e o servidor não monta a ordem.</p>
      </section>

      <section className="space-y-2 rounded-3xl border border-line bg-panel p-4">
        <h2 className="font-display text-2xl">Divulgação</h2>
        <p>
          O autor, João Kury, trabalha em Business Development na Rift (rift.trade), cuja API é uma das rotas comparadas. A Rift é tratada como mais um provedor: sem taxa de integrador, sem ordem de preferência além do custo, e a cotação da Rift é submetida ao mesmo guard.
        </p>
      </section>

      <p>
        <a className="underline decoration-lime/60" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
        . Onde a liquidez do pool vem do endpoint público equivalente, Powered by GeckoTerminal. Este projeto não é parceiro nem endossado pela CoinGecko.
      </p>
    </article>
  );
}

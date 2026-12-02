import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-lime">404</p>
      <h1 className="mt-2 font-display text-4xl">Esse caminho não existe.</h1>
      <p className="mt-3 text-mute">Volte para a busca e escolha uma ação, por exemplo TSLA.</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-lime px-4 py-2 font-semibold text-ink">
        Buscar
      </Link>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bingo do Bar | Sistema de bingo 90 bolas para bares" },
      {
        name: "description",
        content:
          "Plataforma completa de bingo 90 bolas para bares: painel admin rastreável, POS de venda de cartelas, telão ao vivo e cartela digital no celular.",
      },
      { property: "og:title", content: "Bingo do Bar | Sistema de bingo 90 bolas" },
      {
        property: "og:description",
        content: "Rodadas automáticas, sorteio auditado, caixa 100% rastreável e telão em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODULES = [
  { to: "/admin", title: "Painel Admin", desc: "Bares, rodadas, caixa, auditoria e equipe. Tudo rastreável." },
  { to: "/bar", title: "Balcão / POS", desc: "Vende cartela, imprime com QR e conduz o sorteio." },
  { to: "/tv", title: "Telão ao vivo", desc: "Bola gigante, painel 1–90, prêmio e ganhadores em tempo real." },
  { to: "/jogar", title: "Cartela digital", desc: "O cliente escaneia o QR e joga direto no celular." },
] as const;

function Index() {
  return (
    <main className="min-h-screen bg-background">
      <section className="mx-auto max-w-5xl px-6 py-20 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Bingo 90 bolas · UK style</p>
        <h1 className="mt-4 text-5xl font-black leading-tight text-foreground sm:text-6xl">
          O bingo do seu bar, <span className="text-primary">nível profissional</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          Rodadas automáticas a cada X minutos, sorteio auditado bola a bola, cartelas impressas com QR,
          telão em tempo real e caixa 100% rastreável.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild><Link to="/bar">Abrir o balcão</Link></Button>
          <Button size="lg" variant="outline" asChild><Link to="/tv">Ver o telão</Link></Button>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-24 sm:grid-cols-2">
        {MODULES.map((m) => (
          <Link key={m.to} to={m.to} className="group rounded-2xl bg-card p-6 ring-1 ring-border transition hover:ring-primary">
            <h2 className="text-xl font-bold text-foreground group-hover:text-primary">{m.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}

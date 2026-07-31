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
  { to: "/admin", title: "Painel Admin", desc: "Bares, rodadas, caixa, auditoria e equipe. Tudo rastreável.", chip: "♠" },
  { to: "/bar", title: "Balcão / POS", desc: "Vende cartela, imprime com QR e conduz o sorteio.", chip: "♦" },
  { to: "/tv", title: "Telão ao vivo", desc: "Bola gigante, painel 1–90, prêmio e ganhadores em tempo real.", chip: "♥" },
  { to: "/jogar", title: "Cartela digital", desc: "O cliente escaneia o QR e joga direto no celular.", chip: "♣" },
  { to: "/online", title: "Sala Online", desc: "Carteira digital, compra de cartela e sorteio verificável.", chip: "★" },
] as const;

function Index() {
  return (
    <main className="min-h-screen">
      <div className="marquee-lights h-1.5 w-full opacity-80" />

      <section className="mx-auto max-w-5xl px-6 py-20 text-center">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/60 px-4 py-1.5 text-xs uppercase tracking-[0.35em] text-primary">
          ★ Welcome to fabulous bingo night ★
        </div>
        <h1 className="text-gold-gradient text-6xl leading-[0.95] sm:text-8xl">
          BINGO ROYALE
        </h1>
        <p className="mt-3 text-sm uppercase tracking-[0.45em] text-accent">
          90 bolas · ao vivo · direto do seu bar
        </p>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          A energia dos cassinos de Las Vegas no balcão: rodadas automáticas, sorteio auditado bola a bola,
          cartelas impressas com QR, telão em tempo real e caixa 100% rastreável.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button size="lg" className="gold-frame font-display text-lg tracking-widest" asChild>
            <Link to="/bar">ABRIR O BALCÃO</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="font-display border-accent/60 text-lg tracking-widest text-accent hover:bg-accent hover:text-accent-foreground"
            asChild
          >
            <Link to="/tv">VER O TELÃO</Link>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="font-display text-lg tracking-widest"
            asChild
          >
            <Link to="/online">JOGAR ONLINE</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-24 sm:grid-cols-2">
        {MODULES.map((m) => (
          <Link
            key={m.to}
            to={m.to}
            className="group relative overflow-hidden rounded-2xl border border-border bg-card/80 p-6 transition hover:border-primary hover:shadow-[var(--shadow-gold)]"
          >
            <span className="absolute -right-4 -top-6 text-8xl text-primary/10 transition group-hover:text-primary/25">
              {m.chip}
            </span>
            <h2 className="text-2xl text-primary">{m.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
          </Link>
        ))}
      </section>

      <div className="marquee-lights h-1.5 w-full opacity-80" />
    </main>
  );
}

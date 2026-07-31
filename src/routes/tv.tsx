import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { BallBoard, BigBall } from "@/components/BallBoard";
import { formatMoney, PATTERN_LABEL, ROUND_STATUS_LABEL } from "@/lib/bingo";

export const Route = createFileRoute("/tv")({
  head: () => ({
    meta: [
      { title: "Telão ao vivo | Bingo do Bar" },
      { name: "description", content: "Telão do bingo ao vivo: bolas sorteadas, prêmio acumulado e ganhadores em tempo real." },
      { property: "og:title", content: "Telão ao vivo | Bingo do Bar" },
      { property: "og:description", content: "Bolas sorteadas e prêmios em tempo real no telão do bar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TvPage,
});

type Round = {
  id: string;
  code: string;
  status: string;
  pot: number;
  card_price: number;
  drawn_numbers: number[];
  scheduled_at: string;
  venue_id: string;
};

function TvPage() {
  const [round, setRound] = useState<Round | null>(null);
  const [venueName, setVenueName] = useState("");
  const [winners, setWinners] = useState<any[]>([]);
  const [qr, setQr] = useState<string>("");
  const [now, setNow] = useState(Date.now());

  const slug = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("bar")
    : null;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let venueQuery = supabase.from("venues").select("id, name, slug").limit(1);
      if (slug) venueQuery = supabase.from("venues").select("id, name, slug").eq("slug", slug).limit(1);
      const { data: venues } = await venueQuery;
      const venue = venues?.[0];
      if (!venue || cancelled) return;
      setVenueName(venue.name);
      const { data: rounds } = await supabase
        .from("rounds")
        .select("*")
        .eq("venue_id", venue.id)
        .not("status", "in", "(finished,cancelled)")
        .order("scheduled_at", { ascending: true })
        .limit(1);
      if (cancelled) return;
      setRound((rounds?.[0] as Round) ?? null);
    }
    load();
    const poll = setInterval(load, 8000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [slug]);

  useEffect(() => {
    if (!round) return;
    const channel = supabase
      .channel(`tv-${round.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rounds", filter: `id=eq.${round.id}` }, (payload) => {
        setRound(payload.new as Round);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "winners", filter: `round_id=eq.${round.id}` }, () => {
        loadWinners(round.id).then(setWinners);
      })
      .subscribe();
    loadWinners(round.id).then(setWinners);
    return () => {
      supabase.removeChannel(channel);
    };
  }, [round?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    QRCode.toDataURL(`${window.location.origin}/jogar`, { margin: 1, width: 320 }).then(setQr);
  }, []);

  const drawn = round?.drawn_numbers ?? [];
  const last = drawn.length ? drawn[drawn.length - 1] : null;
  const previous = drawn.slice(-6, -1).reverse();
  const countdown = useMemo(() => {
    if (!round || round.status !== "selling") return null;
    const diff = new Date(round.scheduled_at).getTime() - now;
    if (diff <= 0) return "00:00";
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [round, now]);

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">{venueName || "Telão"}</p>
            <h1 className="text-4xl font-black text-foreground sm:text-5xl">BINGO 90 BOLAS</h1>
          </div>
          <div className="text-right">
            <p className="text-sm uppercase tracking-widest text-muted-foreground">Prêmio acumulado</p>
            <p className="text-4xl font-black text-primary">{formatMoney(round?.pot ?? 0)}</p>
          </div>
        </header>

        {!round ? (
          <p className="py-24 text-center text-2xl text-muted-foreground">
            Nenhuma rodada aberta no momento. Fale com o balcão!
          </p>
        ) : (
          <div className="grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="space-y-6">
              <div className="flex flex-wrap items-center gap-8 rounded-2xl bg-card p-6 ring-1 ring-border">
                <BigBall value={last} />
                <div className="space-y-3">
                  <p className="text-sm uppercase tracking-widest text-muted-foreground">
                    Rodada {round.code} · {ROUND_STATUS_LABEL[round.status]}
                  </p>
                  {countdown && (
                    <p className="text-3xl font-bold text-foreground">Começa em {countdown}</p>
                  )}
                  <p className="text-lg text-muted-foreground">
                    {drawn.length} de 90 bolas · cartela {formatMoney(round.card_price)}
                  </p>
                  <div className="flex gap-2">
                    {previous.map((n) => (
                      <span key={n} className="flex size-12 items-center justify-center rounded-full bg-secondary text-lg font-bold text-secondary-foreground">
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <BallBoard drawn={drawn} />
            </section>

            <aside className="space-y-6">
              <div className="rounded-2xl bg-card p-6 text-center ring-1 ring-border">
                <p className="mb-3 text-sm uppercase tracking-widest text-muted-foreground">Jogue pelo celular</p>
                {qr && <img src={qr} alt="QR Code para jogar" className="mx-auto rounded-lg" />}
                <p className="mt-3 text-sm text-muted-foreground">Aponte a câmera e ative sua cartela</p>
              </div>
              <div className="rounded-2xl bg-card p-6 ring-1 ring-border">
                <p className="mb-3 text-sm uppercase tracking-widest text-muted-foreground">Ganhadores</p>
                {winners.length === 0 ? (
                  <p className="text-muted-foreground">Ninguém bateu ainda 👀</p>
                ) : (
                  <ul className="space-y-2">
                    {winners.map((w) => (
                      <li key={w.id} className="flex justify-between text-foreground">
                        <span>{PATTERN_LABEL[w.pattern]} · {w.cards?.serial}</span>
                        <span className="font-bold text-primary">{formatMoney(w.prize)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

async function loadWinners(roundId: string) {
  const { data } = await supabase
    .from("winners")
    .select("id, pattern, prize, cards(serial)")
    .eq("round_id", roundId)
    .order("created_at");
  return data ?? [];
}
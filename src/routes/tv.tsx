import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { BigBall } from "@/components/BallBoard";
import { Flashboard } from "@/components/Flashboard";
import { PatternPreview } from "@/components/PatternPreview";
import { WinnerOverlay, type WinnerBanner } from "@/components/WinnerOverlay";
import { formatMoney, PATTERN_LABEL, ROUND_STATUS_LABEL } from "@/lib/bingo";
import { ballNickname, callerPhrase } from "@/lib/bingo-calls";

export const Route = createFileRoute("/tv")({
  head: () => ({
    meta: [
      { title: "Telão ao vivo | Bingo Royale" },
      { name: "description", content: "Flashboard 90 bolas ao vivo: bola do locutor, prêmio acumulado, padrão em jogo e ganhadores em tempo real." },
      { property: "og:title", content: "Telão ao vivo | Bingo Royale" },
      { property: "og:description", content: "Flashboard 90 bolas, jackpot e ganhadores em tempo real no telão do bar." },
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
  const [banner, setBanner] = useState<WinnerBanner | null>(null);
  const [qr, setQr] = useState<string>("");
  const [now, setNow] = useState(Date.now());
  const [voiceOn, setVoiceOn] = useState(false);
  const spokenRef = useRef<number | null>(null);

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
        loadWinners(round.id).then((list) => {
          setWinners(list);
          const latest = list[list.length - 1];
          if (latest) {
            setBanner({
              id: latest.id,
              pattern: latest.pattern,
              prize: latest.prize,
              serial: latest.cards?.serial ?? null,
            });
            setTimeout(() => setBanner(null), 9000);
          }
        });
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
  const previous = drawn.slice(-7, -1).reverse();
  const remaining = 90 - drawn.length;

  // Locutor: anuncia a bola em voz alta (opt-in, exigido pelos navegadores).
  useEffect(() => {
    if (!voiceOn || !last || typeof window === "undefined") return;
    if (spokenRef.current === last) return;
    spokenRef.current = last;
    const synth = window.speechSynthesis;
    if (!synth) return;
    const utter = new SpeechSynthesisUtterance(callerPhrase(last));
    utter.lang = "pt-BR";
    utter.rate = 0.95;
    synth.cancel();
    synth.speak(utter);
  }, [last, voiceOn]);

  const pattern = useMemo(() => {
    const claimed = new Set(winners.map((w) => w.pattern));
    if (!claimed.has("line")) return "line";
    if (!claimed.has("double_line")) return "double_line";
    return "full_house";
  }, [winners]);

  const countdown = useMemo(() => {
    if (!round || round.status !== "selling") return null;
    const diff = new Date(round.scheduled_at).getTime() - now;
    if (diff <= 0) return "00:00";
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [round, now]);

  const tickerItems = [
    `Rodada ${round?.code ?? "—"}`,
    `Cartela ${formatMoney(round?.card_price ?? 0)}`,
    `${drawn.length} bolas chamadas · faltam ${remaining}`,
    "Escaneie o QR e jogue pelo celular",
    `Valendo: ${PATTERN_LABEL[pattern]}`,
    "Boa sorte a todos ★",
  ];

  return (
    <main className="min-h-screen overflow-hidden">
      {banner && <WinnerOverlay winner={banner} onDone={() => setBanner(null)} />}
      <div className="marquee-lights-animated h-2 w-full" />

      <div className="mx-auto max-w-[1600px] px-6 py-5">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.45em] text-accent">
              ★ {venueName || "Bingo Royale"} ★
            </p>
            <h1 className="text-gold-gradient text-5xl leading-none sm:text-7xl">BINGO ROYALE</h1>
            <p className="mt-1 text-xs uppercase tracking-[0.35em] text-muted-foreground">
              90 bolas · sorteio auditado
            </p>
          </div>
          <div className="flex items-end gap-8">
            <div className="text-right">
              <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Bolas</p>
              <p className="font-display text-4xl text-foreground tabular-nums">
                {drawn.length}<span className="text-muted-foreground">/90</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Jackpot da rodada</p>
              <p className="jackpot-shimmer font-display text-6xl leading-none">
                {formatMoney(round?.pot ?? 0)}
              </p>
            </div>
            <button
              onClick={() => setVoiceOn((v) => !v)}
              className="rounded-full border border-border px-4 py-1.5 text-xs uppercase tracking-widest text-muted-foreground transition hover:border-primary hover:text-primary"
            >
              Locutor {voiceOn ? "ON" : "OFF"}
            </button>
          </div>
        </header>

        {!round ? (
          <div className="py-28 text-center">
            <p className="font-display text-5xl text-primary">Próxima rodada em breve</p>
            <p className="mt-3 text-xl text-muted-foreground">Garanta sua cartela no balcão 🍻</p>
          </div>
        ) : (
          <div className="grid gap-5 py-5 xl:grid-cols-[380px_minmax(0,1fr)_320px]">
            <section className="space-y-5">
              <div className="gold-frame rounded-2xl bg-card/70 p-6 text-center">
                <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                  Rodada {round.code} · {ROUND_STATUS_LABEL[round.status]}
                </p>
                <div className="mt-4 flex justify-center">
                  <BigBall value={last} showNickname />
                </div>
                {countdown && (
                  <p className="mt-4 font-display text-4xl text-accent">Começa em {countdown}</p>
                )}
              </div>

              <div className="rounded-2xl bg-card/70 p-5 ring-1 ring-border">
                <p className="mb-3 text-xs uppercase tracking-[0.35em] text-muted-foreground">
                  Últimas chamadas
                </p>
                <div className="flex flex-wrap gap-2">
                  {previous.length === 0 && <span className="text-muted-foreground">—</span>}
                  {previous.map((n, i) => (
                    <span
                      key={n}
                      className="flex size-12 items-center justify-center rounded-full bg-secondary font-display text-xl text-secondary-foreground tabular-nums"
                      style={{ opacity: 1 - i * 0.13 }}
                    >
                      {n}
                    </span>
                  ))}
                </div>
                {last && (
                  <p className="mt-3 text-sm italic text-muted-foreground">“{ballNickname(last)}”</p>
                )}
              </div>

              <div className="rounded-2xl bg-card/70 p-5 ring-1 ring-border">
                <PatternPreview pattern={pattern} />
              </div>
            </section>

            <section>
              <Flashboard drawn={drawn} />
            </section>

            <aside className="space-y-5">
              <div className="gold-frame rounded-2xl bg-card/70 p-5 text-center">
                <p className="mb-3 text-xs uppercase tracking-[0.35em] text-muted-foreground">
                  Jogue pelo celular
                </p>
                {qr && <img src={qr} alt="QR Code para jogar" className="mx-auto rounded-lg" />}
                <p className="mt-3 text-sm text-muted-foreground">
                  Aponte a câmera e ative sua cartela
                </p>
              </div>
              <div className="rounded-2xl bg-card/70 p-5 ring-1 ring-border">
                <p className="mb-3 text-xs uppercase tracking-[0.35em] text-muted-foreground">
                  Quadro de ganhadores
                </p>
                {winners.length === 0 ? (
                  <p className="text-muted-foreground">Ninguém bateu ainda 👀</p>
                ) : (
                  <ul className="space-y-2">
                    {winners.map((w) => (
                      <li key={w.id} className="flex justify-between border-b border-border/60 pb-1.5 text-foreground">
                        <span className="text-sm">
                          {PATTERN_LABEL[w.pattern]} · {w.cards?.serial}
                        </span>
                        <span className="font-display text-lg text-primary">{formatMoney(w.prize)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-2xl bg-card/70 p-5 text-center ring-1 ring-border">
                <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Bolas restantes</p>
                <p className="font-display text-6xl text-primary tabular-nums">{remaining}</p>
              </div>
            </aside>
          </div>
        )}
      </div>

      <div className="overflow-hidden border-y border-border bg-card/60 py-2">
        <div className="animate-ticker flex w-max gap-10 whitespace-nowrap">
          {[...tickerItems, ...tickerItems].map((t, i) => (
            <span key={i} className="font-display text-lg uppercase tracking-[0.25em] text-primary/80">
              ★ {t}
            </span>
          ))}
        </div>
      </div>
      <div className="marquee-lights-animated h-2 w-full" />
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

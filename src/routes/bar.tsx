import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  createRound,
  drawBall,
  getMyAccess,
  listRoundCards,
  sellCards,
  setRoundStatus,
  confirmWinner,
  adjustWallet,
} from "@/lib/bingo.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { BallBoard, BigBall } from "@/components/BallBoard";
import { BingoCardGrid } from "@/components/BingoCardGrid";
import { evaluateCard, formatMoney, PATTERN_LABEL, ROUND_STATUS_LABEL } from "@/lib/bingo";

export const Route = createFileRoute("/bar")({
  head: () => ({
    meta: [
      { title: "Painel do Bar | Bingo do Bar" },
      { name: "description", content: "Venda cartelas, abra rodadas e conduza o sorteio do bingo direto do balcão." },
      { property: "og:title", content: "Painel do Bar | Bingo do Bar" },
      { property: "og:description", content: "Venda de cartelas e controle do sorteio em tempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BarPage,
});

function BarPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const access = useServerFn(getMyAccess);
  const doCreateRound = useServerFn(createRound);
  const doSell = useServerFn(sellCards);
  const doDraw = useServerFn(drawBall);
  const doStatus = useServerFn(setRoundStatus);
  const doCards = useServerFn(listRoundCards);
  const doWinner = useServerFn(confirmWinner);
  const doWallet = useServerFn(adjustWallet);

  const [venue, setVenue] = useState<any>(null);
  const [round, setRound] = useState<any>(null);
  const [cards, setCards] = useState<any[]>([]);
  const [qty, setQty] = useState(1);
  const [ownerLabel, setOwnerLabel] = useState("");
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [walletEmail, setWalletEmail] = useState("");
  const [walletAmount, setWalletAmount] = useState(20);
  const autoRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", search: { next: "/bar" } as never });
  }, [user, loading, navigate]);

  const refresh = useCallback(async () => {
    const me = await access({});
    const venueId = me.venueId;
    const { data: venues } = await supabase
      .from("venues")
      .select("*")
      .order("name");
    const mine = venueId ? venues?.find((v) => v.id === venueId) : venues?.[0];
    if (!mine) return;
    setVenue(mine);
    const { data: rounds } = await supabase
      .from("rounds")
      .select("*")
      .eq("venue_id", mine.id)
      .not("status", "in", "(finished,cancelled)")
      .order("scheduled_at")
      .limit(1);
    const active = rounds?.[0] ?? null;
    setRound(active);
    if (active) setCards(await doCards({ data: { roundId: active.id } }));
    else setCards([]);
  }, [access, doCards]);

  useEffect(() => {
    if (user) refresh().catch((e) => toast.error(e.message));
  }, [user, refresh]);

  const runDraw = useCallback(async () => {
    if (!round) return;
    try {
      const res = await doDraw({ data: { roundId: round.id } });
      setRound(res.round);
    } catch (e: any) {
      toast.error(e.message);
      setAuto(false);
    }
  }, [round, doDraw]);

  useEffect(() => {
    if (autoRef.current) clearInterval(autoRef.current);
    if (auto && round?.status === "running" && venue) {
      autoRef.current = setInterval(runDraw, (venue.auto_draw_seconds ?? 4) * 1000);
    }
    return () => {
      if (autoRef.current) clearInterval(autoRef.current);
    };
  }, [auto, round?.status, venue, runDraw]);

  async function action(fn: () => Promise<unknown>, msg?: string) {
    setBusy(true);
    try {
      await fn();
      if (msg) toast.success(msg);
      await refresh();
    } catch (e: any) {
      toast.error(e.message ?? "Deu ruim");
    } finally {
      setBusy(false);
    }
  }

  async function printCards(source: "app" | "printed") {
    if (!round) return;
    setBusy(true);
    try {
      const created: any[] = (await doSell({
        data: { roundId: round.id, quantity: qty, source, ownerLabel: ownerLabel || undefined, paid: true },
      })) as any[];
      toast.success(`${created.length} cartela(s) vendida(s)`);
      setOwnerLabel("");
      await openPrintWindow(created, round.code, venue?.name ?? "");
      await refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const drawn: number[] = round?.drawn_numbers ?? [];

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Painel do Bar</p>
            <h1 className="text-3xl font-black">{venue?.name ?? "Carregando..."}</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild><Link to="/tv">Abrir telão</Link></Button>
            <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Sair</Button>
          </div>
        </header>

        {!round ? (
          <Card>
            <CardHeader><CardTitle>Nenhuma rodada aberta</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                disabled={busy || !venue}
                onClick={() =>
                  action(
                    () => doCreateRound({ data: { venueId: venue.id, minutesAhead: venue.round_interval_minutes } }),
                    "Rodada aberta!",
                  )
                }
              >
                Abrir rodada em {venue?.round_interval_minutes ?? 5} min
              </Button>
              <Button variant="outline" disabled={busy || !venue}
                onClick={() => action(() => doCreateRound({ data: { venueId: venue.id, minutesAhead: 0 } }), "Rodada aberta!")}>
                Abrir agora
              </Button>
              <Button variant="secondary" disabled={busy || !venue}
                onClick={() =>
                  action(
                    () =>
                      doCreateRound({
                        data: {
                          venueId: venue.id,
                          minutesAhead: venue.round_interval_minutes,
                          mode: "online",
                        },
                      }),
                    "Sala online aberta!",
                  )
                }>
                Abrir sala online
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>
                  Rodada {round.code}{" "}
                  <Badge variant="secondary">{ROUND_STATUS_LABEL[round.status]}</Badge>
                  {round.mode === "online" && <Badge className="ml-2">Online</Badge>}
                </CardTitle>
                <span className="text-lg font-bold text-primary">{formatMoney(round.pot)}</span>
              </CardHeader>
              <CardContent className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
                <div className="flex flex-col items-center gap-4">
                  <BigBall value={drawn.length ? drawn[drawn.length - 1] : null} />
                  <p className="text-sm text-muted-foreground">{drawn.length}/90 bolas</p>
                </div>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {round.status !== "running" && (
                      <Button disabled={busy} onClick={() => action(() => doStatus({ data: { roundId: round.id, status: "running" } }), "Sorteio iniciado")}>
                        Iniciar sorteio
                      </Button>
                    )}
                    {round.status === "running" && (
                      <>
                        <Button disabled={busy} onClick={runDraw}>Sortear bola</Button>
                        <Button variant="outline" disabled={busy} onClick={() => action(() => doStatus({ data: { roundId: round.id, status: "paused" } }), "Pausado")}>
                          Pausar
                        </Button>
                      </>
                    )}
                    <Button variant="destructive" disabled={busy} onClick={() => action(() => doStatus({ data: { roundId: round.id, status: "finished" } }), "Rodada encerrada")}>
                      Encerrar
                    </Button>
                    <label className="ml-auto flex items-center gap-2 text-sm">
                      <Switch checked={auto} onCheckedChange={setAuto} />
                      Sorteio automático ({venue?.auto_draw_seconds ?? 4}s)
                    </label>
                  </div>
                  <BallBoard drawn={drawn} />
                  <p className="break-all font-mono text-[11px] text-muted-foreground">
                    Hash do sorteio (publicado antes da 1ª bola): {round.server_seed_hash ?? "—"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Vender cartelas</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-4">
                <div className="space-y-2">
                  <Label htmlFor="qty">Quantidade</Label>
                  <Input id="qty" type="number" min={1} max={50} value={qty} className="w-28"
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="owner">Cliente / mesa</Label>
                  <Input id="owner" value={ownerLabel} placeholder="Mesa 7" onChange={(e) => setOwnerLabel(e.target.value)} />
                </div>
                <Button disabled={busy} onClick={() => printCards("printed")}>Vender e imprimir</Button>
                <Button variant="outline" disabled={busy} onClick={() => printCards("app")}>Vender com QR (celular)</Button>
                <p className="w-full text-sm text-muted-foreground">
                  Preço unitário {formatMoney(round.card_price)} · {round.prize_percent}% vai pro prêmio
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Cartelas em jogo ({cards.length})</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((c) => {
                  const res = evaluateCard(c.numbers, drawn);
                  return (
                    <div key={c.id} className="space-y-2 rounded-xl border border-border p-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-mono">{c.serial}</span>
                        <Badge variant="outline">{c.source === "app" ? "QR" : "Impressa"}</Badge>
                      </div>
                      <BingoCardGrid card={c.numbers} drawn={drawn} compact />
                      <p className="text-xs text-muted-foreground">
                        {c.owner_label ?? "sem nome"} · {res.marked}/15 marcados
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {(["line", "double_line", "full_house"] as const).map((p) =>
                          res[p] ? (
                            <Button key={p} size="sm" variant="secondary" disabled={busy}
                              onClick={() =>
                                action(
                                  () => doWinner({ data: { roundId: round.id, cardId: c.id, pattern: p, prize: prizeFor(p, round) } }),
                                  "Prêmio confirmado!",
                                )
                              }>
                              Pagar {PATTERN_LABEL[p]}
                            </Button>
                          ) : null,
                        )}
                      </div>
                    </div>
                  );
                })}
                {cards.length === 0 && <p className="text-muted-foreground">Nenhuma cartela vendida ainda.</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Caixa da carteira digital</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-4">
                <div className="space-y-2">
                  <Label htmlFor="we">E-mail do jogador</Label>
                  <Input id="we" value={walletEmail} placeholder="cliente@email.com"
                    onChange={(e) => setWalletEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wa">Valor (R$)</Label>
                  <Input id="wa" type="number" min={1} className="w-28" value={walletAmount}
                    onChange={(e) => setWalletAmount(Number(e.target.value))} />
                </div>
                <Button disabled={busy || !walletEmail}
                  onClick={() => action(() => doWallet({ data: { email: walletEmail, amount: walletAmount, type: "deposit", note: "Recarga no balcão" } }), "Saldo creditado")}>
                  Creditar recarga
                </Button>
                <Button variant="outline" disabled={busy || !walletEmail}
                  onClick={() => action(() => doWallet({ data: { email: walletEmail, amount: walletAmount, type: "withdrawal", note: "Saque no balcão" } }), "Saque registrado")}>
                  Registrar saque
                </Button>
                <p className="w-full text-sm text-muted-foreground">
                  Toda recarga e saque fica no extrato do jogador e no log de auditoria.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  );
}

function prizeFor(pattern: "line" | "double_line" | "full_house", round: any) {
  const pct =
    pattern === "line"
      ? Number(round.prize_line_percent ?? 20)
      : pattern === "double_line"
        ? Number(round.prize_double_percent ?? 30)
        : Number(round.prize_full_percent ?? 50);
  return Math.round(Number(round.pot ?? 0) * (pct / 100) * 100) / 100;
}

async function openPrintWindow(cards: any[], code: string, venueName: string) {
  if (typeof window === "undefined") return;
  const origin = window.location.origin;
  const blocks = await Promise.all(
    cards.map(async (c) => {
      const qr = await QRCode.toDataURL(`${origin}/jogar?c=${c.claim_token}`, { margin: 1, width: 140 });
      const grid = (c.numbers as (number | null)[][])
        .map((row) => `<tr>${row.map((n) => `<td>${n ?? ""}</td>`).join("")}</tr>`)
        .join("");
      return `<div class="card"><header><strong>${venueName}</strong><span>${code} · ${c.serial}</span></header>
        <table>${grid}</table>
        <footer><img src="${qr}" /><span>Escaneie para jogar no celular</span></footer></div>`;
    }),
  );
  const win = window.open("", "_blank", "width=900,height=1200");
  if (!win) return;
  win.document.write(`<html><head><title>Cartelas ${code}</title><style>
    body{font-family:system-ui;padding:16px}
    .card{border:2px solid #111;border-radius:10px;padding:10px;margin-bottom:14px;page-break-inside:avoid}
    header{display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px}
    table{width:100%;border-collapse:collapse}
    td{border:1px solid #444;height:42px;text-align:center;font-size:19px;font-weight:700;width:11.1%}
    footer{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:11px}
    img{width:74px;height:74px}
  </style></head><body>${blocks.join("")}</body></html>`);
  win.document.close();
  win.focus();
  win.print();
}